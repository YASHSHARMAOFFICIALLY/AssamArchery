import type { ContentKind, PublicContent } from "../src/lib/content.ts";
import type { Answers } from "../src/lib/registration.ts";
import type { Bucket, StoredFiles } from "./files.ts";
import type { Sql } from "./session.ts";

export const CONTENT_FILE = "public/content.json";
export const MEMBERS_FILE = "public/members.json";

type Row = { id: string; kind: ContentKind; answers: Answers; files: StoredFiles };

/** Gives a stored item the shape that pages and forms use, with files as addresses. */
function toItem({ id, answers, files }: Row) {
  const addresses = Object.entries(files).map(([name, { key }]) => {
    return [name, key.replace("public/", "/api/files/")];
  });
  return { id, ...answers, ...Object.fromEntries(addresses) };
}

export async function listContent(sql: Sql, kind: ContentKind) {
  const rows = await sql`
    select id, kind, answers, files, updated_at::text as version
    from content where kind = ${kind} order by created_at desc, id
  `;
  return (rows as (Row & { version: string })[]).map((row) => ({ ...toItem(row), version: row.version }));
}

export async function findFiles(sql: Sql, id: string, kind: ContentKind): Promise<StoredFiles | null> {
  const rows = await sql`select files from content where id = ${id} and kind = ${kind}`;
  return rows[0]?.files ?? null;
}

export async function addContent(sql: Sql, userId: string, kind: ContentKind, answers: Answers, files: StoredFiles) {
  await sql`
    insert into content (kind, answers, files, updated_by)
    values (${kind}, ${JSON.stringify(answers)}, ${JSON.stringify(files)}, ${userId})
  `;
}

type Change = {
  id: string;
  answers: Answers;
  files: StoredFiles;
  /** The files before this change. */
  existing: StoredFiles;
  /** The version that was open in the form. */
  version: string;
};

/** Returns false if someone else changed or deleted the item in the meantime. */
export async function changeContent(sql: Sql, userId: string, { id, answers, files, existing, version }: Change) {
  const rows = await sql`
    update content
    set answers = ${JSON.stringify(answers)}, files = ${JSON.stringify(files)},
      updated_by = ${userId}, updated_at = now()
    where id = ${id} and files = ${JSON.stringify(existing)}::jsonb and updated_at::text = ${version}
    returning id
  `;
  return rows.length > 0;
}

/** Returns the deleted item, or null if there was none. */
export async function deleteContent(sql: Sql, id: string): Promise<Omit<Row, "id"> | null> {
  const rows = await sql`delete from content where id = ${id} returning kind, answers, files`;
  return (rows as Row[])[0] ?? null;
}

const MAX_PUBLISH_TRIES = 5;

/**
 * Writes what "read" returns. If someone else published while it was reading, it reads again,
 * so older data never replaces newer data.
 */
export async function publish(bucket: Bucket, key: string, read: () => Promise<object>) {
  try {
    await writeLatest(bucket, key, read);
  } catch (error) {
    throw new Error(`${key}: ${error}`);
  }
}

async function writeLatest(bucket: Bucket, key: string, read: () => Promise<object>) {
  const httpMetadata = { contentType: "application/json" };
  for (let attempt = 0; attempt < MAX_PUBLISH_TRIES; attempt++) {
    const current = await bucket.get(key);
    const { etag } = current ?? await bucket.put(key, "{}", { httpMetadata }) as { etag: string };
    const oldValue = current && await new Response(current.body).text();
    const value = JSON.stringify(await read());
    // Each write is billed, and most nights nothing changed.
    if (value === oldValue) return;
    const saved = await bucket.put(key, value, { httpMetadata, onlyIf: { etagMatches: etag } });
    if (saved) return;
  }
  throw new Error("others kept publishing at the same time");
}

/**
 * Writes everything public into one file, which visitors read instead of the database.
 * ponytail: rewrites the whole file on each save. Split it by kind if it grows past about 1 MB.
 */
export function publishContent(sql: Sql, bucket: Bucket) {
  return publish(bucket, CONTENT_FILE, () => readPublicContent(sql));
}

async function readPublicContent(sql: Sql) {
  const rows = await sql`select id, kind, answers, files from content order by created_at desc, id`;
  // Tournaments appear among the events, so nobody has to type them twice.
  const tournaments = await sql`
    select id, name as title, level, venue as location, notes as body,
      start_date::text as "startDate", end_date::text as "endDate"
    from tournaments
  `;
  const content: PublicContent = {};
  if (tournaments.length > 0) content.event = [...tournaments] as never;
  for (const row of rows as Row[]) (content[row.kind] ??= []).push(toItem(row) as never);
  return content;
}

/** Publishes approved archers, coaches and officials. People under 18 are left out. */
export function publishMembers(sql: Sql, bucket: Bucket) {
  return publish(bucket, MEMBERS_FILE, () => readPublicMembers(sql));
}

/**
 * Whether everyone may read the name in this row of user_roles. One registration with a birth date under 18 is
 * enough to hide a person everywhere, because the date in another one may be wrong.
 */
export const isAdult = (sql: Sql) => sql`(
  (user_roles.details->>'dob')::date <= (now() at time zone 'Asia/Kolkata')::date - interval '18 years'
  and not exists (
    select 1 from user_roles same_person
    where same_person.user_id = user_roles.user_id
      and (same_person.details->>'dob')::date > (now() at time zone 'Asia/Kolkata')::date - interval '18 years'
  )
)`;

async function readPublicMembers(sql: Sql) {
  const rows = await sql`
    select user_roles.role, user_roles.member_id as "memberId", users.full_name as "fullName",
      district_associations.name as district, user_roles.details->>'gender' as gender,
      coalesce(user_roles.details->>'playingCategory', user_roles.details->>'level') as category
    from user_roles
    join users on users.id = user_roles.user_id
    left join district_associations on district_associations.id = user_roles.district_association_id
    where user_roles.status = 'active' and user_roles.member_id is not null
      and user_roles.role in ('archer', 'coach', 'technical_official')
      and ${isAdult(sql)}
    order by users.full_name
  `;
  const members: Record<string, object[]> = {};
  for (const { role, ...member } of rows) (members[role] ??= []).push(member);
  return members;
}
