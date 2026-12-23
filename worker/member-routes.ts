import { districts, listFields } from "../src/lib/registration.ts";
import type { PublicRole } from "../src/lib/registration.ts";
import { checkAnswers } from "./answers.ts";
import { isOverAttempts } from "./attempts.ts";
import { publishMembers } from "./content.ts";
import { checkFiles, deleteFiles, sendFile, storeFiles } from "./files.ts";
import { anyone, forUsers, isAdmin, LOCKED, refuse, reply } from "./http.ts";
import type { Handler, Routes } from "./http.ts";
import {
  addRole, canManageMembers, createDistrictAccount, decide, findMember, findRejectedFiles,
  listDistrictAccounts, listMembers, registerAccount, resetPassword,
} from "./members.ts";
import type { Application, Decision } from "./members.ts";
import {
  cleanLine, isId, readAccount, readEmail, readFields, readForm, readName, readNetwork, readRole,
} from "./request.ts";
import { readSession } from "./session.ts";

// Per network, every 15 minutes. A club may register many people from one place.
const MAX_REGISTRATIONS = 20;
const statuses = ["pending", "active", "rejected", "suspended"];

async function readApplication(role: PublicRole, data: Record<string, unknown>, form: FormData) {
  if (data.hasConsent !== true) return "Please agree to how your details are used.";
  const answers = checkAnswers(listFields(role), data);
  if (typeof answers === "string") return answers;
  const files = await checkFiles(listFields(role), answers, form);
  if (typeof files === "string") return files;
  return { answers: { ...answers, consentAt: new Date().toISOString() }, files };
}

/** Registers a new person, or adds a role to the person who is signed in. */
const register: Handler = async ({ request, env, sql }) => {
  const attemptKey = `register ${readNetwork(request)}`;
  if (await isOverAttempts(sql, attemptKey, MAX_REGISTRATIONS)) return refuse(429, LOCKED);

  const body = await readForm(request);
  if (!body) return refuse(400, "The form could not be read. Please keep all files under 20 MB together.");
  const role = readRole(body.data.role);
  if (!role) return refuse(400, "Choose a role.");

  // Said openly, so a signed-in parent can still register a child as a new person.
  const isAddingRole = body.data.isAddingRole === true;
  const user = isAddingRole ? await readSession(sql, request) : null;
  if (isAddingRole && !user) return refuse(401, "Please log in again.");
  const account = user ? null : readAccount(body.data);
  if (typeof account === "string") return refuse(400, account);
  const checked = await readApplication(role, body.data, body.form);
  if (typeof checked === "string") return refuse(400, checked);

  const applicant = { userId: user?.id ?? null, email: account?.email ?? null };
  const replacedFiles = await findRejectedFiles(sql, applicant, role);
  const files = await storeFiles(env.FILES, "members", checked.files);
  const application: Application = { role, answers: checked.answers, files };
  let isSaved = false;
  try {
    if (account) isSaved = await registerAccount(sql, account, application);
    else if (user) isSaved = await addRole(sql, user.id, application);
  } finally {
    await deleteFiles(env.FILES, isSaved ? replacedFiles : files);
  }
  if (user && !isSaved) return refuse(409, "You already have this role, or it is waiting for approval.");
  // The same answer for new and known emails, so nobody can find out who has an account.
  return reply(200, { ok: true });
};

const showMembers = forUsers(canManageMembers, async ({ url, sql }, user) => {
  const query = url.searchParams;
  const status = query.get("status") ?? "pending";
  if (!statuses.includes(status)) return refuse(400, "Unknown status.");
  const list = await listMembers(sql, user, {
    status,
    role: readRole(query.get("role")) ?? "",
    search: cleanLine(query.get("search"), 100) ?? "",
    page: Math.min(Math.max(Math.trunc(Number(query.get("page"))) || 1, 1), 1000),
  });
  return reply(200, list);
});

const showMember = forUsers(anyone, async ({ url, sql }, user) => {
  const id = url.searchParams.get("id");
  const member = isId(id) ? await findMember(sql, user, id) : null;
  if (!member) return refuse(404, "Not found.");
  // The browser needs to know which files exist, not where they are stored.
  return reply(200, { ...member, files: Object.keys(member.files) });
});

const showMemberFile = forUsers(anyone, async ({ url, env, sql }, user) => {
  const id = url.searchParams.get("id");
  const member = isId(id) ? await findMember(sql, user, id) : null;
  const name = url.searchParams.get("name") ?? "";
  const file = member && Object.hasOwn(member.files, name) ? member.files[name] : null;
  const response = file && await sendFile(env.FILES, file, "private, no-store");
  return response || refuse(404, "Not found.");
});

const decideMember = forUsers(canManageMembers, async ({ request, env, sql }, user) => {
  const { id, decision, reason } = await readFields(request);
  const isDecision = decision === "active" || decision === "rejected" || decision === "suspended";
  if (!isId(id) || !isDecision) return refuse(400, "Request not understood.");
  const cleanReason = cleanLine(reason, 300) ?? "";
  if (decision === "rejected" && !cleanReason) return refuse(400, "Write a reason, so the person can correct it.");

  const isDecided = await decide(sql, user, id, decision as Decision, cleanReason);
  // Also after a refusal: an earlier try may have saved the decision but failed to publish it.
  await publishMembers(sql, env.FILES);
  if (!isDecided) return refuse(409, "This was already decided, or it is not yours to decide.");
  return reply(200, { ok: true });
});

const giveNewPassword = forUsers(isAdmin, async ({ request, sql }) => {
  const { userId } = await readFields(request);
  const password = isId(userId) ? await resetPassword(sql, userId) : null;
  if (!password) return refuse(400, "The password of this account cannot be reset here.");
  return reply(200, { password });
});

const showDistricts = forUsers(isAdmin, async ({ sql }) => {
  return reply(200, { accounts: await listDistrictAccounts(sql) });
});

const addDistrict = forUsers(isAdmin, async ({ request, sql }) => {
  const fields = await readFields(request);
  const fullName = readName(fields.fullName);
  const email = readEmail(fields.email);
  const district = districts.find((name) => name === fields.district);
  if (!fullName || !email || !district) return refuse(400, "Fill in the name, email and district.");
  const password = await createDistrictAccount(sql, fullName, email, district);
  if (!password) return refuse(409, "This email already has an account.");
  return reply(200, { password });
});

export const memberRoutes: Routes = {
  "POST /api/register": register,
  "GET /api/members": showMembers,
  "POST /api/members": decideMember,
  "GET /api/member": showMember,
  "GET /api/member/file": showMemberFile,
  "POST /api/member/password": giveNewPassword,
  "GET /api/districts": showDistricts,
  "POST /api/districts": addDistrict,
};
