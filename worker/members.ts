import { randomBytes } from "node:crypto";
import type { Role } from "../src/lib/roles.ts";
import { publicRoles } from "../src/lib/roles.ts";
import type { Answers, PublicRole } from "../src/lib/registration.ts";
import type { StoredFiles } from "./files.ts";
import { hashPassword, verifyPassword } from "./password.ts";
import { countYears, isReady } from "./payments.ts";
import { readDistrictLimit } from "./session.ts";
import type { SessionUser, Sql } from "./session.ts";

export type Account = { fullName: string; email: string; password: string };
export type Application = { role: PublicRole; answers: Answers; files: StoredFiles };
/** "rejected" sends a registration back for correction. "refused" is final. */
export type Decision = "active" | "rejected" | "suspended" | "refused";
export type MemberFilter = {
  /** Empty for every status. The same goes for the others. */
  status: string;
  role: string;
  search: string;
  gender: string;
  category: string;
};

const PAGE_SIZE = 25;
const publicRoleList: string[] = [...publicRoles];

/**
 * Saves an application, and the person's name if one is given. Both or nothing: saveWithFiles deletes the new
 * files after an error. Returns false if this person already has the role or is waiting for it.
 */
async function saveRole(sql: Sql, userId: string, application: Application, fullName: string | null = null) {
  const { role, answers, files } = application;
  const rows = await sql`
    with saved as (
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
      returning user_id
    )
    update users set full_name = coalesce(${fullName}::text, full_name)
    from saved where users.id = saved.user_id
    returning users.id
  `;
  return rows.length > 0;
}

/** Creates a new person with their first application. Returns false if the email is in use. */
async function addAccount(sql: Sql, account: Account, { role, answers, files }: Application) {
  const passwordHash = await hashPassword(account.password);
  const rows = await sql`
    with applicant as (
      insert into users (email, full_name, password_hash)
      values (${account.email}, ${account.fullName}, ${passwordHash})
      on conflict (email) do nothing
      returning id
    )
    insert into user_roles (user_id, role, details, files, district_association_id)
    select id, ${role}, ${JSON.stringify(answers)}::jsonb, ${JSON.stringify(files)}::jsonb,
      (select id from district_associations where name = ${String(answers.district ?? "")})
    from applicant
    returning id
  `;
  return rows.length > 0;
}

/**
 * Registers a new person. Someone whose applications were all rejected cannot log in, so they may
 * apply again here, but only with their own password: their old documents are in the account.
 */
export async function registerAccount(sql: Sql, account: Account, application: Application) {
  const [known] = await sql`
    select id, password_hash, not exists (
      select 1 from user_roles where user_id = users.id and status not in ('rejected', 'refused')
    ) as "isRejected"
    from users where email = ${account.email}
  `;
  if (!known) return addAccount(sql, account, application);

  const isOwner = await verifyPassword(account.password, known.password_hash);
  if (!isOwner || !known.isRejected) return false;
  // The name may be what had to be corrected.
  return saveRole(sql, known.id, application, account.fullName);
}

type Applicant = { userId: string | null; email: string | null };

/** Files of a rejected application, which a new one replaces. */
export async function findRejectedFiles(sql: Sql, applicant: Applicant, role: PublicRole): Promise<StoredFiles> {
  const rows = await sql`
    select user_roles.files from user_roles join users on users.id = user_roles.user_id
    where (users.id = ${applicant.userId}::uuid or users.email = ${applicant.email}::text)
      and user_roles.role = ${role} and user_roles.status = 'rejected'
  `;
  return rows[0]?.files ?? {};
}

export async function addRole(sql: Sql, userId: string, application: Application) {
  return saveRole(sql, userId, application);
}

/** Admins see everyone who can register. District officers see only their own district. */
export const canManageMembers = (user: SessionUser) => user.roles.includes("admin") || Boolean(user.districtId);

/** The people this user may see and who fit the filter. The list and the download both use it. */
function matchMembers(sql: Sql, user: SessionUser, filter: MemberFilter) {
  const districtId = readDistrictLimit(user);
  const pattern = `%${filter.search.replace(/[\\%_]/g, "\\$&")}%`;
  return sql`
    from user_roles
    join users on users.id = user_roles.user_id
    left join district_associations on district_associations.id = user_roles.district_association_id
    where user_roles.role = any(${publicRoleList}::text[])
      and (${filter.status} = '' or user_roles.status = ${filter.status} or (
        ${filter.status} = 'unpaid' and user_roles.status = 'active'
        and coalesce(user_roles.paid_until, '-infinity') < (now() at time zone 'Asia/Kolkata')::date
      ) or (
        ${filter.status} = 'ready' and ${isReady(sql, true)}
      ) or (
        ${filter.status} = 'first-fee' and user_roles.status = 'pending' and not ${isReady(sql, true)}
      ))
      and (${filter.gender} = '' or user_roles.details->>'gender' = ${filter.gender})
      and (${filter.category} = '' or ${filter.category} in (
        user_roles.details->>'playingCategory', user_roles.details->>'level', user_roles.details->>'function',
        user_roles.details->>'post'
      ) or user_roles.details->'events' @> to_jsonb(${filter.category}::text))
      and (${filter.role} = '' or user_roles.role = ${filter.role})
      and (${districtId}::uuid is null or user_roles.district_association_id = ${districtId})
      and (users.full_name ilike ${pattern} or users.email ilike ${pattern} or user_roles.member_id ilike ${pattern}
        -- The Health tab names a registration like this.
        or user_roles.id::text = ${filter.search})
  `;
}

/** Gives the last page when "page" is past the end, for example after the only person on it was approved. */
export async function listMembers(sql: Sql, user: SessionUser, filter: MemberFilter, page: number) {
  const rows = await sql`
    select user_roles.id, users.full_name as "fullName", users.email, user_roles.role, user_roles.status,
      user_roles.member_id as "memberId", user_roles.created_at as "createdAt",
      user_roles.paid_until::text as "paidUntil",
      district_associations.name as district, user_roles.details->>'dob' as dob,
      coalesce(
        user_roles.details->>'playingCategory', user_roles.details->>'level', user_roles.details->>'function',
        user_roles.details->>'post',
        (
          select string_agg(event, ', ')
          from jsonb_array_elements_text(user_roles.details->'events') as event
        )
      ) as category,
      user_roles.files ? 'photo' as "hasPhoto", left(md5(user_roles.files::text), 8) as "filesVersion",
      count(*) over ()::int as total
    ${matchMembers(sql, user, filter)}
    order by user_roles.created_at desc, user_roles.id
    limit ${PAGE_SIZE} offset ${(page - 1) * PAGE_SIZE}
  `;
  if (rows.length === 0 && page > 1) {
    const [{ total }] = await sql`select count(*)::int as total ${matchMembers(sql, user, filter)}`;
    const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
    return listMembers(sql, user, filter, Math.min(lastPage, page - 1));
  }
  return { members: rows, total: rows[0]?.total ?? 0, page, pageSize: PAGE_SIZE };
}

/** How many people each role has, and how many the office can decide about now. */
export async function countMembers(sql: Sql, user: SessionUser, hasFee: boolean) {
  const districtId = readDistrictLimit(user);
  const [roles, [tournaments]] = await Promise.all([
    sql`
      select role, count(*) filter (where status = 'active')::int as approved,
        count(*) filter (where ${isReady(sql, hasFee)})::int as pending
      from user_roles
      where role = any(${publicRoleList}::text[])
        and (${districtId}::uuid is null or district_association_id = ${districtId})
      group by role
    `,
    sql`
      select count(*)::int as total,
        count(*) filter (where entry_deadline >= (now() at time zone 'Asia/Kolkata')::date)::int as open
      from tournaments
    `,
  ]);
  return { roles, tournaments };
}

/** Everyone who fits the filter, with contact details. Identity numbers and files are left out on purpose. */
export async function exportMembers(sql: Sql, user: SessionUser, filter: MemberFilter) {
  return sql`
    select user_roles.member_id as "memberId", users.full_name as "fullName", user_roles.role, user_roles.status,
      district_associations.name as district, users.email,
      user_roles.details->>'phone' as phone,
      user_roles.details->>'dob' as dob,
      user_roles.details->>'gender' as gender,
      user_roles.details->>'playingCategory' as "playingCategory",
      user_roles.details->>'nsrsId' as "nsrsId",
      user_roles.details->>'aaiId' as "aaiId",
      user_roles.details->>'fatherName' as "fatherName",
      user_roles.details->>'guardianName' as "guardianName",
      user_roles.details->>'guardianPhone' as "guardianPhone",
      to_char(user_roles.created_at at time zone 'Asia/Kolkata', 'YYYY-MM-DD') as "registeredOn",
      to_char(user_roles.member_since at time zone 'Asia/Kolkata', 'YYYY-MM-DD') as "memberSince",
      user_roles.paid_until::text as "paidUntil"
    ${matchMembers(sql, user, filter)}
    order by district_associations.name, users.full_name
  `;
}

/** Changes with everything an officer checks before a decision: the name, the answers and the files. */
const readVersion = (sql: Sql) => sql`
  md5(concat_ws('|', users.full_name, user_roles.details::text, user_roles.files::text))
`;

/** One application with its details. People may open their own; managers those in their scope. */
export async function findMember(sql: Sql, user: SessionUser, id: string) {
  const isAllowed = canManageMembers(user);
  const districtId = isAllowed ? readDistrictLimit(user) : null;
  const rows = await sql`
    select user_roles.id, user_roles.user_id as "userId", users.full_name as "fullName", users.email,
      user_roles.role, user_roles.status, user_roles.member_id as "memberId", user_roles.details,
      user_roles.files, left(md5(user_roles.files::text), 8) as "filesVersion",
      ${readVersion(sql)} as version,
      user_roles.reject_reason as "rejectReason", user_roles.created_at as "createdAt",
      user_roles.member_since as "memberSince", user_roles.paid_until::text as "paidUntil",
      district_associations.name as district,
      -- An officer does not get the names of other districts, only that there is such an archer.
      case when archer.is_in_scope then archer.full_name end as "archerName",
      coalesce(not archer.is_in_scope, false) as "isArcherElsewhere"
    from user_roles
    join users on users.id = user_roles.user_id
    left join district_associations on district_associations.id = user_roles.district_association_id
    left join lateral (
      select archers.full_name, (
        user_roles.user_id = ${user.id} or ${districtId}::uuid is null
        or archer_roles.district_association_id is not distinct from ${districtId}::uuid
      ) as is_in_scope
      from user_roles archer_roles
      join users archers on archers.id = archer_roles.user_id
      where archer_roles.role = 'archer' and archer_roles.status = 'active'
        and archer_roles.member_id = upper(trim(user_roles.details->>'archerMemberId'))
        -- Applicants see it only after approval, so nobody can look up names by typing member numbers into
        -- the form. Whoever approves the escort has to see it before.
        and user_roles.role = 'escort_attendant'
        and (user_roles.status = 'active' or (${isAllowed} and user_roles.user_id <> ${user.id}))
    ) archer on true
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
      user_roles.reject_reason as "rejectReason", district_associations.name as district,
      user_roles.paid_until::text as "paidUntil", user_roles.details->>'consentAt' as "consentAt"
    from user_roles
    left join district_associations on district_associations.id = user_roles.district_association_id
    where user_roles.user_id = ${userId}
    order by user_roles.created_at
  `;
}

export type MemberChange = {
  id: string;
  fullName: string;
  email: string;
  answers: Answers;
  files: StoredFiles;
  /** What the admin saw before this change. */
  seen: { fullName: string; email: string; details: Answers; files: StoredFiles };
};

/**
 * Corrects a member's name, email, answers and files. The birth date belongs to the person, so it is corrected in
 * their other registrations too. Returns false if someone else changed them in the meantime, or if it is the
 * account of another admin.
 * A new email also ends every link and session, and the password: they may belong to a stranger at the wrong address.
 * Admins who correct their own email keep the password. No link is ever sent for their account.
 */
export async function changeMember(sql: Sql, user: SessionUser, change: MemberChange) {
  const { id, fullName, email, answers, files, seen } = change;
  const dob = answers.dob ?? null;
  // Nobody knows this password. The member needs a new one.
  const unknownHash = email === seen.email ? null : await hashPassword(makePassword());
  const rows = await sql`
    with changed as (
      update user_roles
      set details = ${JSON.stringify(answers)}::jsonb, files = ${JSON.stringify(files)}::jsonb,
        district_association_id = (
          select id from district_associations where name = ${String(answers.district ?? "")}
        )
      where id = ${id} and files = ${JSON.stringify(seen.files)}::jsonb
        and details = ${JSON.stringify(seen.details)}::jsonb
        and role = any(${publicRoleList}::text[])
        and exists (
          select 1 from users
          where users.id = user_id and full_name = ${seen.fullName} and email = ${seen.email}
        )
        and (user_id = ${user.id} or not exists (
          select 1 from user_roles other where other.user_id = user_roles.user_id and other.role = 'admin'
        ))
      returning user_id
    ), moved as (
      select user_id from changed where ${email}::text <> ${seen.email}::text
    ), links as (
      delete from password_resets using moved where password_resets.user_id = moved.user_id
    ), closed as (
      -- An admin who corrects their own email stays logged in here.
      delete from sessions using moved
      where sessions.user_id = moved.user_id and sessions.token_hash <> ${user.tokenHash}
    ), other_roles as (
      update user_roles set details = jsonb_set(user_roles.details, '{dob}', to_jsonb(${dob}::text))
      from changed
      where user_roles.user_id = changed.user_id and user_roles.id <> ${id}
        and user_roles.details->>'dob' <> ${dob}::text
    )
    update users set full_name = ${fullName}, email = ${email},
      password_hash = case when users.id = ${user.id} then password_hash
        else coalesce(${unknownHash}::text, password_hash) end
    from changed where users.id = changed.user_id
    returning users.id
  `;
  return rows.length > 0;
}

type OwnChange = { id: string; category: string; files: StoredFiles; seenFiles: StoredFiles };

/**
 * Saves an archer's own photo and category at once. Returns false if it is not their own approved
 * registration, or if it was changed in the meantime.
 */
export async function changeOwnArcher(sql: Sql, user: SessionUser, { id, category, files, seenFiles }: OwnChange) {
  const rows = await sql`
    update user_roles
    set details = jsonb_set(details, '{playingCategory}', to_jsonb(${category}::text)),
      files = ${JSON.stringify(files)}::jsonb
    where id = ${id} and user_id = ${user.id} and role = 'archer' and status = 'active'
      and files = ${JSON.stringify(seenFiles)}::jsonb
    returning id
  `;
  return rows.length > 0;
}

type LeavingMember = {
  id: string;
  userId: string;
  memberId: string | null;
  /** The texts that stand for this person in the activity list. */
  names: string[];
};

/**
 * Deletes one registration, and the account too when it was the only one. The activity list keeps
 * what was done, but no longer the name. The fee of someone who was never approved goes back: see returnFees.
 * Returns the files that are no longer needed and the payments to return, or null for a person who is entered in a tournament, so no
 * entry list loses them silently.
 */
export async function deleteMember(
  sql: Sql, { id, userId, memberId, names }: LeavingMember,
): Promise<{ files: StoredFiles; feeIds: string[] } | null> {
  const [, fees, rows] = await sql.transaction([
    // Like changeOrder: waits for a payment that is just being opened or saved, so that it is marked too.
    sql`select id from user_roles where id = ${id} for update`,
    sql`
      update payments set refund_due = true
      where user_role_id = ${id} and status <> 'refunded'
        and exists (select 1 from user_roles where id = ${id} and member_id is null)
      returning id
    `,
    sql`
      delete from user_roles
      where id = ${id} and role = any(${publicRoleList}::text[])
        and not exists (select 1 from entries where user_role_id = ${id})
      returning files
    `,
    sql`
      delete from users
      where id = ${userId} and not exists (select 1 from user_roles where user_id = ${userId})
    `,
    // A line about the person goes with the role whose number it shows, or with the account.
    // Lines from before file 009 have no id. Only those are found by their name.
    sql`
      update activity set subject = ${memberId ?? "Deleted person"}, subject_id = null
      where not exists (select 1 from user_roles where id = ${id})
        and (
          subject_id = ${id}
          or (subject_id = ${userId} and not exists (select 1 from users where id = ${userId}))
          or ((subject_id is null or subject_id = ${userId}) and subject like '%, ' || ${memberId}::text)
          or (subject_id is null and subject = any(${names}::text[]))
        )
    `,
  ]);
  if (rows.length === 0) return null;
  return { files: rows[0].files, feeIds: fees.map((fee) => String(fee.id)) };
}

const ALLOWED_FROM: Record<Decision, string[]> = {
  active: ["pending", "suspended"],
  // Sending an approved member back is how their details get corrected. They keep their number.
  rejected: ["pending", "active", "suspended"],
  suspended: ["active"],
  refused: ["pending", "rejected"],
};

export type DecisionRequest = {
  id: string;
  decision: Decision;
  reason: string;
  /** The version on the screen. District logins have none: they hold no answers and no files. */
  version: string;
  /** Whether there is a yearly fee. Nobody new is approved before it is paid. */
  needsFee: boolean;
};

/**
 * Returns false when it is out of scope, someone's own application, already decided, or no longer what was on the
 * screen: someone sent back may have applied again meanwhile. Only an admin can end a suspension that an admin made,
 * and refuse someone for good, because that returns the fee. Whoever was approved once can only be suspended.
 */
export async function decide(sql: Sql, user: SessionUser, request: DecisionRequest) {
  const { id, decision, reason, version, needsFee } = request;
  const districtId = readDistrictLimit(user);
  const isAdmin = user.roles.includes("admin");
  const saved = sql`
    update user_roles
    set status = ${decision}, reviewed_by = ${user.id}, reviewed_at = now(),
      reject_reason = nullif(${reason}, ''),
      member_id = case when ${decision} = 'active' and role <> 'district_association'
        then coalesce(member_id, 'AAA-' || lpad(nextval('member_numbers')::text, 5, '0'))
        else member_id end,
      member_since = case when ${decision} = 'active' then coalesce(member_since, now()) else member_since end
    where id = ${id} and user_id <> ${user.id}
      and (role = 'district_association' or ${version} = (
        select ${readVersion(sql)} from users where users.id = user_roles.user_id
      ))
      and (
        role = any(${publicRoleList}::text[])
        or (${isAdmin} and role = 'district_association' and ${decision} <> 'rejected')
      )
      and status = any(${ALLOWED_FROM[decision]}::text[])
      and (${decision} <> 'refused' or (${isAdmin} and member_id is null))
      and not (
        ${decision} = 'active' and status = 'pending' and role <> 'district_association'
        and not ${isReady(sql, needsFee)}
      )
      and (${districtId}::uuid is null or district_association_id = ${districtId})
      and (${isAdmin} or status <> 'suspended' or not exists (
        select 1 from user_roles reviewer
        where reviewer.user_id = user_roles.reviewed_by and reviewer.role = 'admin'
      ))
    returning id
  `;
  const markFees = sql`
    update payments set refund_due = true
    where user_role_id = ${id} and status <> 'refunded'
      and exists (select 1 from user_roles where id = ${id} and status = 'refused')
  `;
  // The fee was paid before there was a number. It stays readable after the registration is deleted.
  const numberFees = sql`
    update payments set member_id = user_roles.member_id
    from user_roles where user_roles.id = ${id} and user_role_id = user_roles.id and payments.member_id is null
  `;
  const [rows] = await sql.transaction([
    saved,
    markFees,
    numberFees,
    // The first approval may be in a later year than the payment.
    ...(decision === "active" ? [countYears(sql, sql`select ${id}::uuid as id`)] : []),
  ]);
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
    sql`delete from password_resets where user_id = ${userId}`,
  ]);
  return rows.length > 0 ? password : null;
}

/** Replaces the password and closes every session except the one in use. */
export async function changePassword(sql: Sql, userId: string, password: string, keepTokenHash: string) {
  const passwordHash = await hashPassword(password);
  await sql.transaction([
    sql`update users set password_hash = ${passwordHash} where id = ${userId}`,
    sql`delete from sessions where user_id = ${userId} and token_hash <> ${keepTokenHash}`,
    sql`delete from password_resets where user_id = ${userId}`,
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
    select users.id, user_roles.id as "roleId", users.full_name as "fullName", users.email, user_roles.status,
      district_associations.name as district, users.last_login_at as "lastLoginAt"
    from user_roles
    join users on users.id = user_roles.user_id
    join district_associations on district_associations.id = user_roles.district_association_id
    where user_roles.role = 'district_association'
    order by district_associations.name
  `;
}
