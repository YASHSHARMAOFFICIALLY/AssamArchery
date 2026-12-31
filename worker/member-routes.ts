import { districts, isShown, listFields, listOwnEditableFields } from "../src/lib/registration.ts";
import type { Answers, PublicRole } from "../src/lib/registration.ts";
import { listActivity, recordActivity } from "./activity.ts";
import { checkAnswers } from "./answers.ts";
import { isOverAttempts } from "./attempts.ts";
import { publishMembers } from "./content.ts";
import {
  checkFiles, deleteFiles, keepFiles, listDropped, readStored, saveWithFiles, sendFile, storeFiles,
} from "./files.ts";
import type { Bucket, StoredFiles } from "./files.ts";
import { anyone, forUsers, isAdmin, LOCKED, refuse, reply, replySaved, tryPublish } from "./http.ts";
import type { Env, Handler, Routes } from "./http.ts";
import { listOwnRecords, mergeKnown, pickReused } from "./known.ts";
import type { OwnRecord } from "./known.ts";
import {
  addRole, canManageMembers, changeMember, changeOwnArcher, countMembers, createDistrictAccount, decide, deleteMember, exportMembers, findMember,
  findRejectedFiles, listDistrictAccounts, listMembers, registerAccount, resetPassword,
} from "./members.ts";
import type { Application, Decision, MemberFilter } from "./members.ts";
import { sendDecision } from "./email.ts";
import { countOpenProblems } from "./problems.ts";
import { returnFees } from "./payments.ts";
import { hasPayments } from "./razorpay.ts";
import {
  cleanLine, isId, readAccount, readEmail, readFields, readForm, readName, readNetwork, readRole,
} from "./request.ts";
import { publishResults } from "./results.ts";
import { readSession } from "./session.ts";
import type { Sql } from "./session.ts";
import { mustPayFirst } from "../src/lib/fees.ts";
import { roleLabels } from "../src/lib/roles.ts";
import type { Role } from "../src/lib/roles.ts";

// Per network, every 15 minutes. A club may register many people from one place.
const MAX_REGISTRATIONS = 20;
// Per person, every 15 minutes. Each change writes files and the public lists again.
const MAX_OWN_CHANGES = 10;
const statuses = ["latest", "pending", "active", "rejected", "suspended", "refused", "unpaid", "ready", "first-fee"];

type ApplicationForm = { role: PublicRole; data: Record<string, unknown>; form: FormData };

/** Returns the checked answers and files, or a message. "reused" are the person's own older files. */
async function readApplication(bucket: Bucket, { role, data, form }: ApplicationForm, reused: StoredFiles) {
  if (data.hasConsent !== true) return "Please agree to how your details are used.";
  const fields = listFields(role);
  const answers = checkAnswers(fields, data);
  if (typeof answers === "string") return answers;
  const files = await checkFiles(fields, answers, form, { existing: reused });
  if (typeof files === "string") return files;

  const isNeeded = ({ name }: { name: string }) => {
    return Object.hasOwn(reused, name) && !files.some((file) => file.name === name);
  };
  const needed = fields.filter((field) => isShown(field, answers)).filter(isNeeded);
  // Each role gets its own copy, so deleting one role never takes a file from another.
  const copies = await readStored(bucket, Object.fromEntries(needed.map(({ name }) => [name, reused[name]])));
  if (!copies) return "A saved file is no longer there. Please choose your files again.";
  return { answers: { ...answers, consentAt: new Date().toISOString() }, files: [...files, ...copies] };
}

/** What a signed-in person already told us, to fill in the form of another role. */
const showKnown = forUsers(anyone, async ({ url, sql }, user) => {
  const role = readRole(url.searchParams.get("role"));
  if (!role) return refuse(400, "Choose a role.");
  const records = await listOwnRecords(sql, user.id, role);
  const same = records.find((record) => record.role === role);
  const { answers, files } = mergeKnown(listFields(role), records);
  const shownFiles = Object.entries(files).map(([name, { recordId, filesVersion }]) => {
    return [name, { id: recordId, filesVersion }];
  });
  return reply(200, {
    fullName: user.fullName,
    status: same?.status ?? null,
    rejectReason: same?.rejectReason ?? null,
    answers,
    files: Object.fromEntries(shownFiles),
  });
});

const OTHER_BIRTH_DATE = "This date of birth is not the one in your other registration. "
  + "If the other one is wrong, please ask the association to correct it.";

/** A registration that was sent back or refused does not count: its date may be what was wrong. */
function hasOtherBirthDate(records: OwnRecord[], role: PublicRole, { dob }: Answers) {
  return records.some(({ role: other, status, details }) => {
    const isClosed = status === "rejected" || status === "refused";
    return other !== role && !isClosed && details.dob !== undefined && details.dob !== dob;
  });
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
  const user = isAddingRole ? await readSession(sql, request, hasPayments(env)) : null;
  if (isAddingRole && !user) return refuse(401, "Please log in again.");
  const account = user ? null : readAccount(body.data);
  if (typeof account === "string") return refuse(400, account);
  const records = user ? await listOwnRecords(sql, user.id, role) : [];
  const known = mergeKnown(listFields(role), records).files;
  const reused = pickReused(known, body.data.reusedFiles);
  const checked = await readApplication(env.FILES, { role, ...body }, reused);
  if (typeof checked === "string") return refuse(400, checked);
  if (hasOtherBirthDate(records, role, checked.answers)) return refuse(400, OTHER_BIRTH_DATE);

  const applicant = { userId: user?.id ?? null, email: account?.email ?? null };
  const replacedFiles = await findRejectedFiles(sql, applicant, role);
  const files = await storeFiles(env.FILES, "members", checked.files);
  const application: Application = { role, answers: checked.answers, files };
  const isSaved = await saveWithFiles(env.FILES, { added: files, replaced: replacedFiles }, async () => {
    if (account) return registerAccount(sql, account, application);
    return user ? addRole(sql, user.id, application) : false;
  });
  if (user && !isSaved) return refuse(409, "You already have this role, or it is waiting for approval.");
  // The same answer for new and known emails, so nobody can find out who has an account.
  // The browser finds its own form by this time after the login. It is sent for a form that was not saved too.
  const { consentAt } = checked.answers;
  return reply(200, { ok: true, hasFee: hasPayments(env), consentAt });
};

/** Returns null when the status is unknown. */
function readFilter(fields: Record<string, unknown>): MemberFilter | null {
  const status = statuses.find((name) => name === (fields.status ?? "pending"));
  if (!status) return null;
  return {
    status: status === "latest" ? "" : status,
    role: readRole(fields.role) ?? "",
    search: cleanLine(fields.search, 100) ?? "",
    gender: cleanLine(fields.gender, 100) ?? "",
    category: cleanLine(fields.category, 100) ?? "",
  };
}

const showMembers = forUsers(canManageMembers, async ({ url, sql }, user) => {
  const query = Object.fromEntries(url.searchParams);
  const filter = readFilter(query);
  if (!filter) return refuse(400, "Unknown status.");
  const page = Math.min(Math.max(Math.trunc(Number(query.page)) || 1, 1), 1000);
  return reply(200, await listMembers(sql, user, filter, page));
});

const showSummary = forUsers(canManageMembers, async ({ env, sql }, user) => {
  const [counts, problems] = await Promise.all([
    countMembers(sql, user, hasPayments(env)),
    isAdmin(user) ? countOpenProblems(sql) : 0,
  ]);
  return reply(200, { ...counts, problems });
});

/** A POST, because each download of personal details is recorded. */
const downloadMembers = forUsers(canManageMembers, async ({ request, sql }, user) => {
  const filter = readFilter(await readFields(request));
  if (!filter) return refuse(400, "Unknown status.");
  const members = await exportMembers(sql, user, filter);
  const people = members.length === 1 ? "1 person" : `${members.length} people`;
  await recordActivity(sql, user, "Downloaded member list", people);
  return reply(200, { members });
});

const showMember = forUsers(anyone, async ({ url, env, sql }, user) => {
  const id = url.searchParams.get("id");
  const member = isId(id) ? await findMember(sql, user, id) : null;
  if (!member) return refuse(404, "Not found.");
  // The browser needs to know which files exist, not where they are stored.
  const files = member.files as StoredFiles;
  const images = Object.keys(files).filter((name) => files[name].type.startsWith("image/"));
  return reply(200, { ...member, files: Object.keys(files), images, hasFee: hasPayments(env) });
});

const CHANGED_MEANWHILE = "Someone else just changed this person, or they are an admin. Please open them again.";

/** Public lists and results both show names, and both leave out people under 18. */
function publishPeople(sql: Sql, env: Env) {
  return tryPublish(env, publishMembers(sql, env.FILES), publishResults(sql, env.FILES));
}

type NamedMember = { fullName: string; role: Role; memberId: string | null };

const describe = ({ fullName, role, memberId }: NamedMember) => {
  return [fullName, roleLabels[role], memberId].filter(Boolean).join(", ");
};

const isEmailTaken = (error: unknown) => (error as { code?: string }).code === "23505";

const NEEDS_PASSWORD = "Saved. The email is new, so the old password no longer works. Press Reset password and give "
  + "the member the new one, or ask them to use \"Forgot password\" with the new email.";

/** Lets an admin correct anything in a registration. The role stays the same. */
const editMember = forUsers(isAdmin, async ({ request, env, sql }, user) => {
  const body = await readForm(request);
  if (!body) return refuse(400, "The form could not be read. Please keep all files under 20 MB together.");
  const { id } = body.data;
  const member = isId(id) ? await findMember(sql, user, id) : null;
  const role = readRole(member?.role);
  if (!isId(id) || !member || !role) return refuse(404, "Not found.");

  const { seenDetails, seenName, seenEmail } = body.data;
  const isUnchanged = seenDetails === JSON.stringify(member.details)
    && seenName === member.fullName && seenEmail === member.email;
  if (!isUnchanged) return refuse(409, CHANGED_MEANWHILE);

  const fullName = readName(body.data.fullName);
  const email = readEmail(body.data.email);
  if (!fullName || !email) return refuse(400, "Fill in the name and a valid email address.");
  const fields = listFields(role);
  const answers = checkAnswers(fields, body.data);
  if (typeof answers === "string") return refuse(400, answers);
  const existing: StoredFiles = member.files;
  const checked = await checkFiles(fields, answers, body.form, { existing });
  if (typeof checked === "string") return refuse(400, checked);

  const added = await storeFiles(env.FILES, "members", checked);
  // A document whose question no longer applies is not kept.
  const shownNames = new Set(fields.filter((field) => isShown(field, answers)).map(({ name }) => name));
  const applying = Object.fromEntries(Object.entries(existing).filter(([name]) => shownNames.has(name)));
  const files = { ...keepFiles(fields, applying, added, body.data.removedFiles), ...added };
  const { consentAt } = member.details;

  const change = {
    id,
    fullName,
    email,
    answers: consentAt ? { ...answers, consentAt } : answers,
    files,
    seen: { fullName: member.fullName, email: member.email, details: member.details, files: existing },
  };
  let isSaved = false;
  try {
    const fileChange = { added, replaced: listDropped(existing, files) };
    isSaved = await saveWithFiles(env.FILES, fileChange, () => changeMember(sql, user, change));
  } catch (error) {
    if (isEmailTaken(error)) return refuse(409, "Another account already uses this email.");
    throw error;
  }
  if (!isSaved) return refuse(409, CHANGED_MEANWHILE);
  const subject = describe({ fullName, role, memberId: member.memberId });
  await recordActivity(sql, user, "Changed member details", subject, id);
  const needsPassword = email !== member.email && member.userId !== user.id;
  const warnings = [needsPassword && NEEDS_PASSWORD, await publishPeople(sql, env)];
  return replySaved(warnings.filter(Boolean).join(" ") || undefined);
});

/** Archers change their own photo and category without a new approval. */
const editOwn = forUsers(anyone, async ({ request, env, sql }, user) => {
  const body = await readForm(request);
  if (!body) return refuse(400, "The form could not be read. Please choose a smaller photo.");
  const { id } = body.data;
  const member = isId(id) ? await findMember(sql, user, id) : null;
  const isOwnArcher = member?.userId === user.id && member.role === "archer" && member.status === "active";
  if (!isId(id) || !member || !isOwnArcher) return refuse(404, "Not found.");
  if (await isOverAttempts(sql, `own change ${user.id}`, MAX_OWN_CHANGES)) {
    return refuse(429, "Too many changes. Please wait 15 minutes and try again.");
  }

  const fields = listOwnEditableFields();
  const answers = checkAnswers(fields, body.data);
  if (typeof answers === "string") return refuse(400, answers);
  const existing: StoredFiles = member.files;
  const checked = await checkFiles(fields, answers, body.form, { existing });
  if (typeof checked === "string") return refuse(400, checked);

  const added = await storeFiles(env.FILES, "members", checked);
  const files = { ...existing, ...added };
  const category = String(answers.playingCategory);
  const fileChange = { added, replaced: listDropped(existing, files) };
  const isSaved = await saveWithFiles(env.FILES, fileChange, () => {
    return changeOwnArcher(sql, user, { id, category, files, seenFiles: existing });
  });
  if (!isSaved) return refuse(409, "Your details were changed meanwhile. Please refresh the page and try again.");
  const changes = [
    added.photo && "Changed own photo",
    category !== member.details.playingCategory && `Changed own category to ${category}`,
  ];
  for (const change of changes.filter(Boolean)) {
    await recordActivity(sql, user, String(change), describe(member as NamedMember), id);
  }
  return replySaved(await tryPublish(env, publishMembers(sql, env.FILES)));
});

const FILES_LEFT = "The registration is deleted, but its documents are still in the storage. "
  + "Tell the person who looks after the website: the log names the files.";

const removeMember = forUsers(isAdmin, async ({ request, env, sql }, user) => {
  const { id } = await readFields(request);
  const member = isId(id) ? await findMember(sql, user, id) : null;
  if (!isId(id) || !member) {
    // An earlier try may have deleted the person but failed to publish it.
    await tryPublish(env, publishMembers(sql, env.FILES));
    return refuse(404, "Not found.");
  }
  // How the activity list names this person, before and after they got a number.
  const names = [describe(member as NamedMember), describe({ ...(member as NamedMember), memberId: null })];
  const deleted = await deleteMember(sql, { id, userId: member.userId, memberId: member.memberId, names });
  if (!deleted) return refuse(409, "This person is entered in a tournament. Remove the entry first.");
  // The name is left out: the person's details are meant to be gone.
  await recordActivity(sql, user, "Deleted registration", member.memberId ?? roleLabels[member.role as Role]);
  const areFilesGone = await deleteFiles(env.FILES, deleted.files);
  const publishWarning = await tryPublish(env, publishMembers(sql, env.FILES));
  const feeWarning = await returnFees(sql, env, sql`select unnest(${deleted.feeIds}::uuid[])`);
  const warnings = [areFilesGone ? publishWarning : FILES_LEFT, feeWarning];
  return replySaved(warnings.filter(Boolean).join(" ") || undefined);
});

const showMemberFile = forUsers(anyone, async ({ url, env, sql }, user) => {
  const id = url.searchParams.get("id");
  const member = isId(id) ? await findMember(sql, user, id) : null;
  const name = url.searchParams.get("name") ?? "";
  const file = member && Object.hasOwn(member.files, name) ? member.files[name] : null;
  const response = file && await sendFile(env.FILES, file, "private, no-store");
  return response || refuse(404, "Not found.");
});

const decisionWords: Record<Decision, string> = {
  active: "Approved",
  rejected: "Sent back",
  suspended: "Suspended",
  refused: "Rejected",
};

const isDecision = (value: unknown): value is Decision => Object.hasOwn(decisionWords, String(value));

type Payable = Parameters<typeof mustPayFirst>[0];

const NOT_PAID = "The yearly fee is not paid yet. You can approve this person once it is.";

const NOT_DECIDED = "Not saved. This was already decided, changed meanwhile, or is not yours to decide. "
  + "Please close this person and open them again.";

const decideMember = forUsers(canManageMembers, async ({ request, env, sql, background }, user) => {
  const { id, decision, reason, version } = await readFields(request);
  if (!isId(id) || !isDecision(decision)) return refuse(400, "Request not understood.");
  const cleanReason = cleanLine(reason, 300) ?? "";
  const needsReason = decision === "rejected" || decision === "refused";
  if (needsReason && !cleanReason) return refuse(400, "Write a reason. The person will see it.");
  const needsFee = hasPayments(env);
  if (needsFee && decision === "active") {
    const waiting = await findMember(sql, user, id);
    if (waiting && mustPayFirst(waiting as Payable, needsFee)) return refuse(409, NOT_PAID);
  }

  const decided = { id, decision, reason: cleanReason, version: String(version), needsFee };
  const isDecided = await decide(sql, user, decided);
  if (isDecided) {
    // First, because a second try is refused as already decided, and would never send it.
    sendDecision(sql, env, background, id, decision);
    const member = await findMember(sql, user, id);
    // District logins are decided here too, but they are not members.
    const subject = member ? describe(member as NamedMember) : "District login";
    await recordActivity(sql, user, decisionWords[decision], subject, id);
  }
  // Also after a refusal: an earlier try may have saved the decision but failed to publish it.
  const publishWarning = await publishPeople(sql, env);
  const isRefused = isDecided && decision === "refused";
  const feeWarning = isRefused && await returnFees(sql, env, sql`select id from payments where user_role_id = ${id}`);
  const warnings = [publishWarning, feeWarning];
  if (!isDecided) return refuse(409, NOT_DECIDED);
  return replySaved(warnings.filter(Boolean).join(" ") || undefined);
});

const giveNewPassword = forUsers(isAdmin, async ({ request, sql }, user) => {
  const { userId } = await readFields(request);
  const password = isId(userId) ? await resetPassword(sql, userId) : null;
  if (!password) return refuse(400, "The password of this account cannot be reset here.");
  const [person] = await sql`
    select concat_ws(', ', full_name, (
      select min(member_id) from user_roles where user_id = users.id
    )) as subject
    from users where id = ${String(userId)}
  `;
  await recordActivity(sql, user, "Reset password", person.subject, String(userId));
  return reply(200, { password });
});

const showDistricts = forUsers(isAdmin, async ({ sql }) => {
  return reply(200, { accounts: await listDistrictAccounts(sql) });
});

const addDistrict = forUsers(isAdmin, async ({ request, sql }, user) => {
  const fields = await readFields(request);
  const fullName = readName(fields.fullName);
  const email = readEmail(fields.email);
  const district = districts.find((name) => name === fields.district);
  if (!fullName || !email || !district) return refuse(400, "Fill in the name, email and district.");
  const password = await createDistrictAccount(sql, fullName, email, district);
  if (!password) return refuse(409, "This email already has an account.");
  await recordActivity(sql, user, "Created district login", `${fullName}, ${district}`);
  return reply(200, { password });
});

const showActivity = forUsers(isAdmin, async ({ sql }) => {
  return reply(200, { activity: await listActivity(sql) });
});

export const memberRoutes: Routes = {
  "POST /api/register": register,
  "GET /api/known": showKnown,
  "GET /api/members": showMembers,
  "GET /api/members/summary": showSummary,
  "POST /api/members": decideMember,
  "POST /api/members/download": downloadMembers,
  "GET /api/member": showMember,
  "POST /api/member": editMember,
  "POST /api/member/own": editOwn,
  "POST /api/member/delete": removeMember,
  "GET /api/activity": showActivity,
  "GET /api/member/file": showMemberFile,
  "POST /api/member/password": giveNewPassword,
  "GET /api/districts": showDistricts,
  "POST /api/districts": addDistrict,
};
