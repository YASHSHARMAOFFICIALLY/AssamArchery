import { randomBytes } from "node:crypto";
import type { Role } from "../src/lib/roles.ts";
import { publicRoles } from "../src/lib/roles.ts";
import type { Answers, PublicRole } from "../src/lib/registration.ts";
import type { StoredFiles } from "./files.ts";
import { hashPassword } from "./password.ts";
import type { SessionUser, Sql } from "./session.ts";

export type Account = { fullName: string; email: string; password: string };
export type Application = { role: PublicRole; answers: Answers; files: StoredFiles };
export type Decision = "active" | "rejected" | "suspended";
export type MemberFilter = { status: string; role: string; search: string; page: number };

const PAGE_SIZE = 25;
const publicRoleList: string[] = [...publicRoles];

/** Saves an application. Returns false if this person already has the role or is waiting for it. */
async function saveRole(sql: Sql, userId: string, { role, answers, files }: Application) {
  const rows = await sql`
    insert into user_roles (user_id, role, details, files, district_association_id)
    values (
      ${userId}, ${role}, ${JSON.stringify(answers)}, ${JSON.stringify(files)},
      (select id from district_associations where name = ${String(answers.district ?? "")})
    )
    on conflict (user_id, role) do update
      set details = excluded.details, files = excluded.files, status = 'pending',
        district_association_id = excluded.district_association_id,
        reject_reason = null, reviewed_by = null, reviewed_at = null, created_at = now()
      where user_roles.status = 'rejected'
    returning id
  `;
  return rows.length > 0;
}

/**
 * Creates the account and its first application. An email that is already in use is left
 * unchanged, unless every earlier application for it was rejected: then it may try again.
 */
export async function registerAccount(sql: Sql, account: Account, application: Application) {
  const passwordHash = await hashPassword(account.password);
  const { role, answers, files } = application;
  const rows = await sql`
    with applicant as (
      insert into users (email, full_name, password_hash)
      values (${account.email}, ${account.fullName}, ${passwordHash})
      on conflict (email) do update
        set full_name = excluded.full_name, password_hash = excluded.password_hash
        where not exists (
          select 1 from user_roles where user_id = users.id and status <> 'rejected'
        )
      returning id
    )
    insert into user_roles (user_id, role, details, files, district_association_id)
    select id, ${role}, ${JSON.stringify(answers)}::jsonb, ${JSON.stringify(files)}::jsonb,
      (select id from district_associations where name = ${String(answers.district ?? "")})
    from applicant
    on conflict (user_id, role) do update
      set details = excluded.details, files = excluded.files, status = 'pending',
        district_association_id = excluded.district_association_id,
        reject_reason = null, reviewed_by = null, reviewed_at = null, created_at = now()
    returning id
  `;
  return rows.length > 0;
}

/** Files of a rejected application, which a new one replaces. */
export async function findRejectedFiles(sql: Sql, email: string, role: PublicRole): Promise<StoredFiles> {
  const rows = await sql`
    select user_roles.files from user_roles join users on users.id = user_roles.user_id
    where users.email = ${email} and user_roles.role = ${role} and user_roles.status = 'rejected'
  `;
  return rows[0]?.files ?? {};
}

export async function addRole(sql: Sql, userId: string, application: Application) {
  return saveRole(sql, userId, application);
}

/** Admins see everyone who can register. District officers see only their own district. */
function readScope(user: SessionUser) {
  if (user.roles.includes("admin")) return { isAllowed: true, districtId: null };
  return { isAllowed: Boolean(user.districtId), districtId: user.districtId };
}

export const canManageMembers = (user: SessionUser) => readScope(user).isAllowed;

export async function listMembers(sql: Sql, user: SessionUser, filter: MemberFilter) {
  const { districtId } = readScope(user);
  const pattern = `%${filter.search.replace(/[\\%_]/g, "\\$&")}%`;
  const rows = await sql`
    select user_roles.id, users.full_name as "fullName", users.email, user_roles.role, user_roles.status,
      user_roles.member_id as "memberId", user_roles.created_at as "createdAt",
      district_associations.name as district, count(*) over ()::int as total
    from user_roles
    join users on users.id = user_roles.user_id
    left join district_associations on district_associations.id = user_roles.district_association_id
    where user_roles.role = any(${publicRoleList}::text[])
      and user_roles.status = ${filter.status}
      and (${filter.role} = '' or user_roles.role = ${filter.role})
      and (${districtId}::uuid is null or user_roles.district_association_id = ${districtId})
      and (users.full_name ilike ${pattern} or users.email ilike ${pattern} or user_roles.member_id ilike ${pattern})
    order by user_roles.created_at desc
    limit ${PAGE_SIZE} offset ${(filter.page - 1) * PAGE_SIZE}
  `;
  return { members: rows, total: rows[0]?.total ?? 0, pageSize: PAGE_SIZE };
}

/** One application with its details. People may open their own; managers those in their scope. */
export async function findMember(sql: Sql, user: SessionUser, id: string) {
  const { isAllowed, districtId } = readScope(user);
  const rows = await sql`
    select user_roles.id, user_roles.user_id as "userId", users.full_name as "fullName", users.email,
      user_roles.role, user_roles.status, user_roles.member_id as "memberId", user_roles.details,
      user_roles.files, user_roles.reject_reason as "rejectReason", user_roles.created_at as "createdAt",
      user_roles.reviewed_at as "reviewedAt", district_associations.name as district
    from user_roles
    join users on users.id = user_roles.user_id
    left join district_associations on district_associations.id = user_roles.district_association_id
    where user_roles.id = ${id} and (
      user_roles.user_id = ${user.id}
      or (${isAllowed} and user_roles.role = any(${publicRoleList}::text[])
        and (${districtId}::uuid is null or user_roles.district_association_id = ${districtId}))
    )
  `;
  return rows[0] ?? null;
}

export async function listOwnRoles(sql: Sql, userId: string) {
  return sql`
    select user_roles.id, user_roles.role, user_roles.status, user_roles.member_id as "memberId",
      user_roles.reject_reason as "rejectReason", district_associations.name as district
    from user_roles
    left join district_associations on district_associations.id = user_roles.district_association_id
    where user_roles.user_id = ${userId}
    order by user_roles.created_at
  `;
}

const ALLOWED_FROM: Record<Decision, string[]> = {
  active: ["pending", "suspended"],
  rejected: ["pending"],
  suspended: ["active"],
};

/** Returns false when it is out of scope, someone's own application, or already decided. */
export async function decide(sql: Sql, user: SessionUser, id: string, decision: Decision, reason: string) {
  const { districtId } = readScope(user);
  const rows = await sql`
    update user_roles
    set status = ${decision}, reviewed_by = ${user.id}, reviewed_at = now(),
      reject_reason = nullif(${reason}, ''),
      member_id = case when ${decision} = 'active'
        then coalesce(member_id, 'AAA-' || lpad(nextval('member_numbers')::text, 5, '0'))
        else member_id end
    where id = ${id} and user_id <> ${user.id}
      and role = any(${publicRoleList}::text[])
      and status = any(${ALLOWED_FROM[decision]}::text[])
      and (${districtId}::uuid is null or district_association_id = ${districtId})
    returning id
  `;
  return rows.length > 0;
}

export const makePassword = () => randomBytes(9).toString("base64url");

/** Gives a member a new password and signs them out everywhere. Never works on an admin. */
export async function resetPassword(sql: Sql, userId: string) {
  const password = makePassword();
  const passwordHash = await hashPassword(password);
  const [rows] = await sql.transaction([
    sql`update users set password_hash = ${passwordHash}
        where id = ${userId}
          and not exists (select 1 from user_roles where user_id = ${userId} and role = 'admin')
        returning id`,
    sql`delete from sessions where user_id = ${userId}
          and not exists (select 1 from user_roles where user_id = ${userId} and role = 'admin')`,
  ]);
  return rows.length > 0 ? password : null;
}

/** Replaces the password and closes every session except the one in use. */
export async function changePassword(sql: Sql, userId: string, password: string, keepTokenHash: string) {
  const passwordHash = await hashPassword(password);
  await sql.transaction([
    sql`update users set password_hash = ${passwordHash} where id = ${userId}`,
    sql`delete from sessions where user_id = ${userId} and token_hash <> ${keepTokenHash}`,
  ]);
}

/** Creates the login of a district association. Returns null if the email is in use. */
export async function createDistrictAccount(sql: Sql, fullName: string, email: string, district: string) {
  const password = makePassword();
  const passwordHash = await hashPassword(password);
  const role: Role = "district_association";
  const rows = await sql`
    with officer as (
      insert into users (email, full_name, password_hash)
      select ${email}, ${fullName}, ${passwordHash}
      where exists (select 1 from district_associations where name = ${district})
      on conflict (email) do nothing
      returning id
    )
    insert into user_roles (user_id, role, status, district_association_id)
    select officer.id, ${role}, 'active', district_associations.id
    from officer, district_associations where district_associations.name = ${district}
    returning id
  `;
  return rows.length > 0 ? password : null;
}

export async function listDistrictAccounts(sql: Sql) {
  return sql`
    select users.id, users.full_name as "fullName", users.email, user_roles.status,
      district_associations.name as district, users.last_login_at as "lastLoginAt"
    from user_roles
    join users on users.id = user_roles.user_id
    join district_associations on district_associations.id = user_roles.district_association_id
    where user_roles.role = 'district_association'
    order by district_associations.name
  `;
}
