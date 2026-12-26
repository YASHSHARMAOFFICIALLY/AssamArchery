import { contentKinds, readContentForm } from "../src/lib/content.ts";
import type { ContentKind } from "../src/lib/content.ts";
import type { Answers } from "../src/lib/registration.ts";
import { recordActivity } from "./activity.ts";
import { checkAnswers } from "./answers.ts";
import {
  addContent, changeContent, CONTENT_FILE, deleteContent, findFiles, listContent, MEMBERS_FILE, publishContent,
} from "./content.ts";
import {
  checkFiles, deleteFiles, keepFiles, listDropped, saveWithFiles, sendFile, storeFiles,
} from "./files.ts";
import type { StoredFiles } from "./files.ts";
import { forUsers, isAdmin, refuse, reply, replySaved, tryPublish } from "./http.ts";
import type { Env, Routes } from "./http.ts";
import { reportProblem } from "./problems.ts";
import { isId, readFields, readForm } from "./request.ts";
import { RESULTS_FILE } from "./results.ts";

const MAX_MEGABYTES = 15;
const FILE_ADDRESS = /^\/api\/files\/([0-9a-f-]{36}\.(jpeg|png|webp|pdf))$/;

const snapshots: Record<string, string> = {
  "/api/content": CONTENT_FILE,
  "/api/public-members": MEMBERS_FILE,
  "/api/results": RESULTS_FILE,
};

/** Answers requests for published content. Returns null for every other address. */
export async function servePublic(request: Request, url: URL, env: Env) {
  if (request.method !== "GET") return null;
  if (Object.hasOwn(snapshots, url.pathname)) {
    const file = { key: snapshots[url.pathname], type: "application/json" };
    // Nothing is published yet on a new site, so an empty answer is normal.
    return await sendFile(env.FILES, file, "public, max-age=60") ?? reply(200, {});
  }
  const [, name, extension] = FILE_ADDRESS.exec(url.pathname) ?? [];
  if (!name) return null;
  const type = extension === "pdf" ? "application/pdf" : `image/${extension}`;
  // A changed file always gets a new name, so a browser may keep this one for good.
  const cacheControl = "public, max-age=31536000, immutable";
  return await sendFile(env.FILES, { key: `public/${name}`, type }, cacheControl) ?? refuse(404, "Not found.");
}

const readKind = (value: unknown) => contentKinds.find((kind) => kind === value);

/** For example "News: State championship". The first answer names the item. */
function describe(kind: ContentKind, answers: Answers) {
  const { label, fields } = readContentForm(kind);
  return `${label}: ${answers[fields[0].name]}`;
}

const showContent = forUsers(isAdmin, async ({ url, sql }) => {
  const kind = readKind(url.searchParams.get("kind"));
  if (!kind) return refuse(400, "Unknown kind.");
  return reply(200, { items: await listContent(sql, kind) });
});

/** After a failed publish the website still shows these files, so they stay. */
async function deleteUnshown(env: Env, files: StoredFiles, warning?: string) {
  if (!warning) return deleteFiles(env.FILES, files);
  const keys = Object.values(files).map(({ key }) => key);
  if (keys.length > 0) reportProblem("files-left", "kept after a failed publish:", keys.join());
}

/** Adds an item, or changes the one whose id is given. */
const saveContent = forUsers(isAdmin, async ({ request, env, sql }, user) => {
  const body = await readForm(request);
  const kind = readKind(body?.data.kind);
  if (!body || !kind) return refuse(400, "The form could not be read. Files may be up to 15 MB.");

  const { id } = body.data;
  const existing = isId(id) ? await findFiles(sql, id, kind) : {};
  if (!existing) return refuse(404, "This item was deleted.");

  const { fields } = readContentForm(kind);
  const answers = checkAnswers(fields, body.data);
  if (typeof answers === "string") return refuse(400, answers);
  if (answers.endDate && answers.endDate < answers.startDate) {
    return refuse(400, "The last day must not be before the first day.");
  }
  const checked = await checkFiles(fields, answers, body.form, { maxMegabytes: MAX_MEGABYTES, existing });
  if (typeof checked === "string") return refuse(400, checked);

  const added = await storeFiles(env.FILES, "public", checked);
  const files = { ...keepFiles(fields, existing, added, body.data.removedFiles), ...added };
  // The replaced files are still on the website, so they are deleted after publishing.
  const isSaved = await saveWithFiles(env.FILES, { added, replaced: {} }, async () => {
    if (isId(id)) {
      const version = String(body.data.version);
      return changeContent(sql, user.id, { id, answers, files, existing, version });
    }
    await addContent(sql, user.id, kind, answers, added);
    return true;
  });
  if (!isSaved) return refuse(409, "Someone else just changed this item. Please open it again.");
  await recordActivity(sql, user, isId(id) ? "Changed" : "Published", describe(kind, answers));
  const warning = await tryPublish(env, publishContent(sql, env.FILES));
  await deleteUnshown(env, listDropped(existing, files), warning);
  return replySaved(warning);
});

const removeContent = forUsers(isAdmin, async ({ request, env, sql }, user) => {
  const { id } = await readFields(request);
  const deleted = isId(id) ? await deleteContent(sql, id) : null;
  if (deleted) await recordActivity(sql, user, "Deleted", describe(deleted.kind, deleted.answers));
  // Also when nothing was deleted: an earlier try may have failed to publish.
  const warning = await tryPublish(env, publishContent(sql, env.FILES));
  if (!deleted) return refuse(404, "This item was already deleted.");
  await deleteUnshown(env, deleted.files, warning);
  return replySaved(warning);
});

export const contentRoutes: Routes = {
  "GET /api/content/items": showContent,
  "POST /api/content/items": saveContent,
  "POST /api/content/delete": removeContent,
};
