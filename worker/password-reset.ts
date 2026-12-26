import { site } from "../src/data/site.ts";
import { isOverAttempts } from "./attempts.ts";
import { sendLater } from "./email.ts";
import { isOverLimit, LOCKED, refuse, reply, TOO_MANY } from "./http.ts";
import type { Handler, Routes } from "./http.ts";
import { hashPassword } from "./password.ts";
import { PASSWORD_RULE, readEmail, readFields, readNetwork, readNewPassword } from "./request.ts";
import { hashToken, makeToken, TOKEN_FORMAT } from "./session.ts";
import type { Sql } from "./session.ts";

// Every 15 minutes.
const MAX_PER_NETWORK = 8;
// These keep a stranger from filling someone's mailbox. The first two count for each email and network, or a stranger
// could use them up for the owner of the email.
const MAX_PER_EMAIL = 3;
const MAX_PER_EMAIL_AND_DAY = 6;
/** From all networks together. One network can use up only 6 of them. */
const MAX_FROM_EVERYWHERE = 24;
const DAY_IN_MINUTES = 24 * 60;
const TOO_MANY_TODAY = "Too many links were asked for this email today. Please try again tomorrow, or ask the "
  + "association office for a new password.";

/** Returns null for an unknown email. Admins are left out: whoever opens their mailbox must not get everything. */
export async function createReset(sql: Sql, email: string) {
  const token = makeToken();
  const [, rows] = await sql.transaction([
    sql`delete from password_resets where expires_at < now()`,
    sql`
      with person as (
        select id from users where email = ${email}
          and not exists (select 1 from user_roles where user_id = users.id and role = 'admin')
      ), saved as (
        insert into password_resets (token_hash, user_id, expires_at)
        select ${hashToken(token)}, id, now() + interval '1 hour' from person
      )
      -- Names the account in the Health tab if the email fails, without the address.
      select (
        select coalesce(
          'registration ' || min(user_roles.id::text) filter (where user_roles.role <> 'district_association'),
          'district login of ' || min(district_associations.name),
          'an account without a role'
        )
        from user_roles
        left join district_associations on district_associations.id = user_roles.district_association_id
        where user_roles.user_id = person.id
      ) as about
      from person
    `,
  ]);
  return rows[0] ? { token, about: String(rows[0].about) } : null;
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
  // Unknown emails are counted too, so these answers do not say who has an account.
  const person = `${email} ${network}`;
  if (await isOverAttempts(sql, `forgot ${person}`, MAX_PER_EMAIL)) return refuse(429, LOCKED);
  const isOverDay = await isOverAttempts(sql, `forgot today ${person}`, MAX_PER_EMAIL_AND_DAY, DAY_IN_MINUTES)
    || await isOverAttempts(sql, `forgot today ${email}`, MAX_FROM_EVERYWHERE, DAY_IN_MINUTES);
  if (isOverDay) return refuse(429, TOO_MANY_TODAY);

  sendLater(env, background, "password link", async () => {
    const reset = await createReset(sql, email);
    if (!reset) return null;
    // No name: anyone can register someone else's address, with any text as the name.
    return {
      to: email,
      about: reset.about,
      subject: "Choose a new password",
      lines: [
        "Open this link to choose a new password. It works once, for one hour:",
        // After the "#", so no server log and no other website ever sees it.
        `${site.url}/reset-password#${reset.token}`,
        "If you did not ask for this, you can ignore this email. Your password stays the same.",
      ],
    };
  });
  // The same answer in every case, so nobody can find out who has an account.
  return reply(200, { ok: true });
};

const saveNewPassword: Handler = async ({ request, env, sql }) => {
  const network = readNetwork(request);
  if (await isOverLimit(env.LOGIN_LIMIT_BY_NETWORK, network)) return refuse(429, TOO_MANY);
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
