import { makePassword } from "./members.ts";
import { hashPassword } from "./password.ts";
import type { Sql } from "./session.ts";

export async function listAdmins(sql: Sql) {
  return sql`
    select users.id, users.full_name as "fullName", users.email, user_roles.status
    from user_roles
    join users on users.id = user_roles.user_id
    where user_roles.role = 'admin'
    order by users.full_name, users.id
  `;
}

/**
 * Creates the login of an admin. Returns null if the email is in use: emails are not checked at registration, so
 * an existing account may belong to a stranger and must not become an admin.
 */
export async function createAdmin(sql: Sql, fullName: string, email: string) {
  const password = makePassword();
  const passwordHash = await hashPassword(password);
  const rows = await sql`
    with person as (
      insert into users (email, full_name, password_hash)
      values (${email}, ${fullName}, ${passwordHash})
      on conflict (email) do nothing
      returning id
    )
    insert into user_roles (user_id, role, status)
    select id, 'admin', 'active' from person
    returning user_id as id
  `;
  return rows.length > 0 ? { id: String(rows[0].id), password } : null;
}

export type AdminStatus = "active" | "suspended";

/**
 * Removes or gives back the admin rights of someone else. Returns their name, or null if nothing changed.
 * The lock makes two admins who remove each other take turns, so one active admin always stays.
 */
export async function setAdminStatus(sql: Sql, ownId: string, userId: string, status: AdminStatus) {
  const rows = await sql`
    with active_admins as (
      select user_id from user_roles
      where role = 'admin' and status = 'active'
      order by id
      for update
    )
    update user_roles set status = ${status}, reviewed_by = ${ownId}, reviewed_at = now()
    where role = 'admin' and user_id = ${userId} and user_id <> ${ownId} and status <> ${status}
      and exists (select 1 from active_admins where active_admins.user_id = ${ownId})
    returning (select full_name from users where users.id = user_roles.user_id) as "fullName"
  `;
  return rows.length > 0 ? String(rows[0].fullName) : null;
}

/** Gives another admin a new password and signs them out everywhere. */
export async function resetAdminPassword(sql: Sql, ownId: string, userId: string) {
  const password = makePassword();
  const passwordHash = await hashPassword(password);
  const isOtherAdmin = sql`
    ${userId}::uuid <> ${ownId}::uuid
    and exists (select 1 from user_roles where user_id = ${userId} and role = 'admin')
  `;
  const [rows] = await sql.transaction([
    sql`update users set password_hash = ${passwordHash}
        where id = ${userId} and ${isOtherAdmin}
        returning full_name as "fullName"`,
    sql`delete from sessions where user_id = ${userId} and ${isOtherAdmin}`,
    sql`delete from password_resets where user_id = ${userId} and ${isOtherAdmin}`,
  ]);
  return rows.length > 0 ? { fullName: String(rows[0].fullName), password } : null;
}
