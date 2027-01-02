import { clearAttempts, isOverAttempts } from "./attempts.ts";
import { LOCKED, refuse } from "./http.ts";
import { verifyPassword } from "./password.ts";
import type { SessionUser, Sql } from "./session.ts";

// Per person, every 15 minutes.
const MAX_TRIES = 8;

/** Asks signed-in people for their password again. Returns the refusal to send, or null if it is correct. */
export async function refuseWrongPassword(sql: Sql, user: SessionUser, password: unknown) {
  const attemptKey = `password ${user.id}`;
  if (await isOverAttempts(sql, attemptKey, MAX_TRIES)) return refuse(429, LOCKED);
  const [row] = await sql`select password_hash from users where id = ${user.id}`;
  const isCorrect = await verifyPassword(String(password ?? "").slice(0, 200), row?.password_hash);
  if (!isCorrect) return refuse(400, "Your current password is incorrect.");
  await clearAttempts(sql, attemptKey);
  return null;
}
