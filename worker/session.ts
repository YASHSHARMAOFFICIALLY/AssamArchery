import type { NeonQueryFunction } from "@neondatabase/serverless";
import { createHash, randomBytes } from "node:crypto";
import type { Role } from "../src/lib/roles.ts";

export type Sql = NeonQueryFunction<false, false>;

export type SessionUser = {
  id: string;
  fullName: string;
  roles: Role[];
  /** The district this person manages, if they are a district officer. */
  districtId: string | null;
  tokenHash: string;
};

/**
 * The district this officer is limited to, or null for an admin, who sees them all. Anyone else has no limit to
 * read: a route that forgot to check who is asking fails here, instead of showing every district.
 */
export function readDistrictLimit(user: SessionUser) {
  if (user.roles.includes("admin")) return null;
  if (!user.districtId) throw new Error("Neither an admin nor a district officer.");
  return user.districtId;
}

// The __Host- prefix makes browsers insist on HTTPS and this exact site.
const COOKIE_NAME = "__Host-session";
// 32 random bytes in base64url. Anything else is refused without asking the database.
export const TOKEN_FORMAT = /^[\w-]{43}$/;
const SESSION_DAYS = 7;
const MAX_AGE_SECONDS = SESSION_DAYS * 24 * 60 * 60;
const COOKIE_RULES = "Path=/; HttpOnly; Secure; SameSite=Lax";

export const makeToken = () => randomBytes(32).toString("base64url");

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function readToken(request: Request) {
  const cookies = request.headers.get("cookie") ?? "";
  for (const cookie of cookies.split(";")) {
    const [name, value] = cookie.trim().split("=");
    if (name === COOKIE_NAME && TOKEN_FORMAT.test(value)) return value;
  }
  return null;
}

/** Replaces this browser's old session, if any, and returns the cookie to send. */
export async function createSession(sql: Sql, request: Request, userId: string) {
  const oldToken = readToken(request) ?? "";
  const token = makeToken();
  const expiresAt = new Date(Date.now() + MAX_AGE_SECONDS * 1000).toISOString();
  await sql.transaction([
    sql`delete from sessions where expires_at < now() or token_hash = ${hashToken(oldToken)}`,
    sql`insert into sessions (token_hash, user_id, expires_at)
        values (${hashToken(token)}, ${userId}, ${expiresAt})`,
    sql`update users set last_login_at = now() where id = ${userId}`,
  ]);
  return `${COOKIE_NAME}=${token}; Max-Age=${MAX_AGE_SECONDS}; ${COOKIE_RULES}`;
}

/**
 * Finds the signed-in user. Roles are read fresh, so a suspended role stops at once. "roles" has only approved ones:
 * with a yearly fee, someone who waits for approval is signed in without any, to pay it. logIn has the same rule.
 */
export async function readSession(sql: Sql, request: Request, hasFee: boolean): Promise<SessionUser | null> {
  const token = readToken(request);
  if (!token) return null;

  const rows = await sql`
    select users.id, users.full_name, coalesce(
        array_agg(user_roles.role order by user_roles.created_at) filter (where user_roles.status = 'active'), '{}'
      ) as roles,
      min(user_roles.district_association_id::text)
        filter (where user_roles.role = 'district_association' and user_roles.status = 'active') as district_id
    from sessions
    join users on users.id = sessions.user_id
    join user_roles on user_roles.user_id = users.id
      and (user_roles.status = 'active' or (
        ${hasFee}::boolean and user_roles.status = 'pending' and user_roles.role <> 'district_association'
      ))
    where sessions.token_hash = ${hashToken(token)} and sessions.expires_at > now()
    group by users.id
  `;
  const user = rows[0];
  if (!user) return null;
  return {
    id: user.id,
    fullName: user.full_name,
    roles: user.roles,
    districtId: user.district_id,
    tokenHash: hashToken(token),
  };
}

/** Removes the session and returns a cookie that clears the browser's copy. */
export async function endSession(sql: Sql, request: Request) {
  const token = readToken(request);
  if (token) await sql`delete from sessions where token_hash = ${hashToken(token)}`;
  return `${COOKIE_NAME}=; Max-Age=0; ${COOKIE_RULES}`;
}
