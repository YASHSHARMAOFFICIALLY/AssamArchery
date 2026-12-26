import { createHash, randomBytes } from "node:crypto";
import { site } from "../src/data/site.ts";
import { isOverAttempts } from "./attempts.ts";
import { sendLater } from "./email.ts";
import { isOverLimit, LOCKED, refuse, reply, TOO_MANY } from "./http.ts";
import type { Handler, Routes } from "./http.ts";
import { hashPassword } from "./password.ts";
import { PASSWORD_RULE, readEmail, readFields, readNetwork, readNewPassword } from "./request.ts";
import type { Sql } from "./session.ts";

// Every 15 minutes. The second one keeps a stranger from filling someone's mailbox.
const MAX_PER_NETWORK = 8;
const MAX_PER_EMAIL = 3;
const TOKEN_FORMAT = /^[\w-]{43}$/;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Returns null for an unknown email. Admins are left out: whoever opens their mailbox must not get everything. */
export async function createReset(sql: Sql, email: string) {
  const token = randomBytes(32).toString("base64url");
  const [, rows] = await sql.transaction([
    sql`delete from password_resets where expires_at < now()`,
    sql`
      with person as (
        select id, full_name from users where email = ${email}
          and not exists (select 1 from user_roles where user_id = users.id and role = 'admin')
      ), saved as (
        insert into password_resets (token_hash, user_id, expires_at)
        select ${hashToken(token)}, id, now() + interval '1 hour' from person
      )
      select full_name as "fullName" from person
    `,
  ]);
  return rows[0] ? { token, fullName: String(rows[0].fullName) } : null;
}

/** Works once. Every other link and every session of this person end too. */
async function changeWithLink(sql: Sql, token: string, password: string) {
  const passwordHash = await hashPassword(password);
  const rows = await sql`
    with used as (
      select user_id from password_resets
      where token_hash = ${hashToken(token)} and expires_at > now()
      for update
    ), links as (
      delete from password_resets using used where password_resets.user_id = used.user_id
    ), closed as (
      delete from sessions using used where sessions.user_id = used.user_id
    )
    update users set password_hash = ${passwordHash} from used where users.id = used.user_id
      and not exists (select 1 from user_roles where user_id = users.id and role = 'admin')
    returning users.id
  `;
  return rows.length > 0;
}

const askForLink: Handler = async ({ request, env, sql, background }) => {
  const network = readNetwork(request);
  if (await isOverLimit(env.LOGIN_LIMIT_BY_NETWORK, network)) return refuse(429, TOO_MANY);
  const email = readEmail((await readFields(request)).email);
  if (!email) return refuse(400, "Enter a valid email address.");
  if (await isOverAttempts(sql, `forgot ${network}`, MAX_PER_NETWORK)) return refuse(429, LOCKED);

  if (!await isOverAttempts(sql, `forgot ${email}`, MAX_PER_EMAIL)) {
    sendLater(env, background, "password link", async () => {
      const reset = await createReset(sql, email);
      if (!reset) return null;
      return {
        to: email,
        name: reset.fullName,
        subject: "Choose a new password",
        lines: [
          "Open this link to choose a new password. It works once, for one hour:",
          // After the "#", so no server log and no other website ever sees it.
          `${site.url}/reset-password#${reset.token}`,
          "If you did not ask for this, you can ignore this email. Your password stays the same.",
        ],
      };
    });
  }
  // The same answer in every case, so nobody can find out who has an account.
  return reply(200, { ok: true });
};

const saveNewPassword: Handler = async ({ request, env, sql }) => {
  if (await isOverLimit(env.LOGIN_LIMIT_BY_NETWORK, readNetwork(request))) return refuse(429, TOO_MANY);
  const { token, password } = await readFields(request);
  const newPassword = readNewPassword(password);
  if (!newPassword) return refuse(400, PASSWORD_RULE);
  const isToken = typeof token === "string" && TOKEN_FORMAT.test(token);
  const isSaved = isToken && await changeWithLink(sql, token, newPassword);
  if (!isSaved) return refuse(400, "This link was already used or is too old. Please ask for a new one.");
  return reply(200, { ok: true });
};

export const passwordResetRoutes: Routes = {
  "POST /api/forgot-password": askForLink,
  "POST /api/reset-password": saveNewPassword,
};
