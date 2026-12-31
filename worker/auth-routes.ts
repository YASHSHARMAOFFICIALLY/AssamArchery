import { clearAttempts, isOverAttempts, loginKey } from "./attempts.ts";
import { anyone, forUsers, isOverLimit, LOCKED, refuse, reply, TOO_MANY } from "./http.ts";
import type { Handler, Routes } from "./http.ts";
import { changePassword, listOwnRoles } from "./members.ts";
import { verifyPassword } from "./password.ts";
import { hasPayments } from "./razorpay.ts";
import { PASSWORD_RULE, readCredentials, readFields, readNetwork, readNewPassword } from "./request.ts";
import { createSession, endSession } from "./session.ts";
import { listOwnEntries } from "./tournaments.ts";

// Per network, every 15 minutes.
const MAX_LOGIN_TRIES = 8;

type RoleStatus = { role: string; status: string; reason: string | null };

/** Shown only after a correct password, so it reveals nothing to strangers. */
function explainInactive(roles: RoleStatus[]) {
  if (roles.some(({ status }) => status === "pending")) {
    return { message: "Your account is waiting for approval. You can log in once the association has checked it." };
  }
  const find = (wanted: string) => roles.find(({ status }) => status === wanted);
  const explain = (role?: RoleStatus) => (role?.reason ? ` Reason: ${role.reason}` : "");
  const suspended = find("suspended");
  if (suspended || roles.length === 0) {
    return { message: `Your account is not active.${explain(suspended)} Please contact the association.` };
  }
  // registerAccount in members.ts accepts a new form only if no role is approved, waiting or suspended.
  const sentBack = find("rejected");
  if (!sentBack) {
    return { message: `Your registration was not accepted.${explain(find("refused"))} A fee you paid is returned in full.` };
  }
  return {
    message: `Your registration needs a correction.${explain(sentBack)} You can register again with the same email and password.`,
    rejectedRole: sentBack.role,
  };
}

const logIn: Handler = async ({ request, env, sql }) => {
  const network = readNetwork(request);
  if (await isOverLimit(env.LOGIN_LIMIT_BY_NETWORK, network)) return refuse(429, TOO_MANY);

  const credentials = await readCredentials(request);
  if (!credentials) return refuse(400, "Enter your email or username and password.");
  const { login, password } = credentials;

  const rows = await sql`
    select users.id, users.password_hash,
      coalesce(
        json_agg(json_build_object('role', user_roles.role, 'status', user_roles.status, 'reason', user_roles.reject_reason))
          filter (where user_roles.id is not null),
        '[]'
      ) as roles
    from users
    left join user_roles on user_roles.user_id = users.id
    where users.email = ${login} or users.username = ${login}
    group by users.id
  `;
  const user = rows[0];
  // The id, so email and username share one count.
  const account = user?.id ?? login;
  // The strict count is per network, so a stranger cannot lock the real owner out.
  const attemptKey = loginKey(account, network, user?.password_hash);
  if (await isOverAttempts(sql, attemptKey, MAX_LOGIN_TRIES)) return refuse(429, LOCKED);
  // This one slows down guessing from many networks at once. Networks already locked do not count.
  if (await isOverLimit(env.LOGIN_LIMIT_BY_ACCOUNT, account)) return refuse(429, TOO_MANY);

  const isCorrect = await verifyPassword(password, user?.password_hash);
  if (!isCorrect) return refuse(401, "Email, username or password is incorrect.");
  await clearAttempts(sql, attemptKey);
  const roles: RoleStatus[] = user.roles;
  // The fee comes before the approval, so people who wait have to log in to pay it.
  const canPayFirst = hasPayments(env)
    && roles.some(({ role, status }) => status === "pending" && role !== "district_association");
  if (!canPayFirst && !roles.some(({ status }) => status === "active")) return reply(403, explainInactive(roles));

  const cookie = await createSession(sql, request, user.id);
  return reply(200, { ok: true }, { "Set-Cookie": cookie });
};

const logOut: Handler = async ({ request, sql }) => {
  const cookie = await endSession(sql, request);
  return reply(200, { ok: true }, { "Set-Cookie": cookie });
};

const showUser = forUsers(anyone, async ({ env, sql }, user) => {
  const [memberships, entries] = await Promise.all([
    listOwnRoles(sql, user.id),
    listOwnEntries(sql, user.id),
  ]);
  return reply(200, { fullName: user.fullName, roles: user.roles, memberships, entries, hasFee: hasPayments(env) });
});

const updatePassword = forUsers(anyone, async ({ request, sql }, user) => {
  const { current, password } = await readFields(request);
  const newPassword = readNewPassword(password);
  if (!newPassword) return refuse(400, PASSWORD_RULE);

  const attemptKey = `password ${user.id}`;
  if (await isOverAttempts(sql, attemptKey, MAX_LOGIN_TRIES)) return refuse(429, LOCKED);
  const [row] = await sql`select password_hash from users where id = ${user.id}`;
  const isCorrect = await verifyPassword(String(current ?? "").slice(0, 200), row?.password_hash);
  if (!isCorrect) return refuse(400, "Your current password is incorrect.");

  await clearAttempts(sql, attemptKey);
  await changePassword(sql, user.id, newPassword, user.tokenHash);
  return reply(200, { ok: true });
});

export const authRoutes: Routes = {
  "POST /api/login": logIn,
  "POST /api/logout": logOut,
  "GET /api/me": showUser,
  "POST /api/password": updatePassword,
};
