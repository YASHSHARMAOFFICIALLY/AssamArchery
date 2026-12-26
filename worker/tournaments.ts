import { entryRoles } from "../src/lib/tournaments.ts";
import type { Tournament } from "../src/lib/tournaments.ts";
import type { Answers } from "../src/lib/registration.ts";
import { readDistrictLimit } from "./session.ts";
import type { SessionUser, Sql } from "./session.ts";

const entryRoleList: string[] = [...entryRoles];
const MAX_CANDIDATES = 20;

type RemovedEntry = {
  roleId: string;
  person: string;
  tournament: string;
  place: number | null;
  score: number | null;
};

/** Lists all tournaments, or only the one whose id is given. */
export async function listTournaments(sql: Sql, user: SessionUser, id: string | null = null) {
  const districtId = readDistrictLimit(user);
  const rows = await sql`
    select id, name, level, venue, notes, categories, max_archers as "maxArchers",
      start_date::text as "startDate", end_date::text as "endDate", entry_deadline::text as "entryDeadline",
      entry_deadline >= (now() at time zone 'Asia/Kolkata')::date as "isOpen",
      start_date <= (now() at time zone 'Asia/Kolkata')::date as "hasStarted",
      are_results_public as "areResultsPublic", md5(tournaments::text) as version,
      (
        select count(*)::int from entries
        where entries.tournament_id = tournaments.id
          and (${districtId}::uuid is null or entries.district_association_id = ${districtId})
      ) as "entryCount"
    from tournaments
    where ${id}::uuid is null or id = ${id}
    order by start_date desc, created_at desc
    limit 200
  `;
  return rows as Tournament[];
}

/** The tournament that was open in the form, as listTournaments gave it. */
type SeenTournament = { id: string; version: string };

/** Adds a tournament, or changes the one that was open. Returns false if that one is gone or was changed meanwhile. */
export async function saveTournament(sql: Sql, userId: string, seen: SeenTournament | null, answers: Answers) {
  const { name, level, venue, startDate, endDate, entryDeadline, maxArchers, categories, notes = "" } = answers;
  if (!seen) {
    await sql`
      insert into tournaments
        (name, level, venue, start_date, end_date, entry_deadline, max_archers, categories, notes, created_by)
      values (${name}, ${level}, ${venue}, ${startDate}, ${endDate}, ${entryDeadline}, ${maxArchers},
        ${categories}, ${notes}, ${userId})
    `;
    return true;
  }
  const rows = await sql`
    update tournaments
    set name = ${name}, level = ${level}, venue = ${venue}, start_date = ${startDate}, end_date = ${endDate},
      entry_deadline = ${entryDeadline}, max_archers = ${maxArchers}, categories = ${categories}, notes = ${notes}
    where id = ${seen.id} and md5(tournaments::text) = ${seen.version}
    returning id
  `;
  return rows.length > 0;
}

/** Returns null when districts have already entered people, so their work is never lost. */
export async function deleteTournament(sql: Sql, id: string) {
  const rows = await sql`
    delete from tournaments
    where id = ${id} and not exists (select 1 from entries where tournament_id = ${id})
    returning name
  `;
  return rows[0] ?? null;
}

/**
 * An entry belongs to the district that made it, even if the member moves to another one later.
 * That district then no longer sees the member's birth date, phone number and sports IDs.
 */
export async function listEntries(sql: Sql, user: SessionUser, tournamentId: string) {
  const districtId = readDistrictLimit(user);
  return sql`
    select entries.id as "entryId", user_roles.id, users.full_name as "fullName",
      user_roles.member_id as "memberId", user_roles.role, district_associations.name as district,
      entries.category, entries.gender, user_roles.status,
      case when ${districtId}::uuid is null or user_roles.district_association_id = ${districtId}
        then user_roles.details->>'dob' end as dob,
      case when ${districtId}::uuid is null or user_roles.district_association_id = ${districtId}
        then user_roles.details->>'phone' end as phone,
      case when ${districtId}::uuid is null or user_roles.district_association_id = ${districtId}
        then user_roles.details->>'nsrsId' end as "nsrsId",
      case when ${districtId}::uuid is null or user_roles.district_association_id = ${districtId}
        then user_roles.details->>'aaiId' end as "aaiId",
      case when ${districtId}::uuid is null or tournaments.are_results_public then entries.place end as place,
      case when ${districtId}::uuid is null or tournaments.are_results_public then entries.score end as score
    from entries
    join tournaments on tournaments.id = entries.tournament_id
    join user_roles on user_roles.id = entries.user_role_id
    join users on users.id = user_roles.user_id
    left join district_associations on district_associations.id = entries.district_association_id
    where entries.tournament_id = ${tournamentId}
      and (${districtId}::uuid is null or entries.district_association_id = ${districtId})
    order by district_associations.name, user_roles.role, entries.category, users.full_name
  `;
}

/** Approved members who fit this tournament and are not entered yet. */
export async function listCandidates(sql: Sql, user: SessionUser, tournamentId: string, search: string) {
  const districtId = readDistrictLimit(user);
  const pattern = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
  return sql`
    select user_roles.id, users.full_name as "fullName", user_roles.member_id as "memberId", user_roles.role,
      district_associations.name as district, user_roles.details->>'playingCategory' as category,
      user_roles.details->>'gender' as gender
    from user_roles
    join tournaments on tournaments.id = ${tournamentId}
    join users on users.id = user_roles.user_id
    left join district_associations on district_associations.id = user_roles.district_association_id
    where user_roles.status = 'active' and user_roles.member_id is not null
      and user_roles.role = any(${entryRoleList}::text[])
      and (${districtId}::uuid is null or user_roles.district_association_id = ${districtId})
      and (user_roles.role <> 'archer' or user_roles.details->>'playingCategory' = any(tournaments.categories))
      and (users.full_name ilike ${pattern} or user_roles.member_id ilike ${pattern})
      and not exists (
        select 1 from entries where tournament_id = ${tournamentId} and user_role_id = user_roles.id
      )
    order by users.full_name
    limit ${MAX_CANDIDATES}
  `;
}

/**
 * Enters a member. Returns false if they do not fit, are already entered, entries are closed,
 * or the district already has the most archers allowed in that category and gender.
 */
export async function addEntry(sql: Sql, user: SessionUser, tournamentId: string, userRoleId: string) {
  const districtId = readDistrictLimit(user);
  const [, rows] = await sql.transaction([
    // One entry at a time per tournament, so two people cannot both take the last place.
    sql`select id from tournaments where id = ${tournamentId} for update`,
    sql`
      insert into entries (tournament_id, user_role_id, entered_by, category, gender, district_association_id)
      select tournaments.id, member.id, ${user.id}, member.details->>'playingCategory',
        member.details->>'gender', member.district_association_id
      from tournaments, user_roles member
      where tournaments.id = ${tournamentId} and member.id = ${userRoleId}
        and tournaments.entry_deadline >= (now() at time zone 'Asia/Kolkata')::date
        and member.status = 'active' and member.member_id is not null
        and member.role = any(${entryRoleList}::text[])
        and (${districtId}::uuid is null or member.district_association_id = ${districtId})
        and (
          member.role <> 'archer'
          or (
            member.details->>'playingCategory' = any(tournaments.categories)
            and tournaments.max_archers > (
              select count(*) from entries
              join user_roles entered on entered.id = entries.user_role_id
              where entries.tournament_id = tournaments.id and entered.role = 'archer'
                and entries.district_association_id is not distinct from member.district_association_id
                and entries.category = member.details->>'playingCategory'
                and entries.gender = member.details->>'gender'
            )
          )
        )
      on conflict do nothing
      returning id
    `,
  ]);
  return rows.length > 0;
}

/**
 * Officers may remove their own entries until the deadline or a result, admins at any time.
 * Returns whom and from where, or null.
 */
export async function removeEntry(sql: Sql, user: SessionUser, entryId: string) {
  const districtId = readDistrictLimit(user);
  const rows = await sql`
    delete from entries using tournaments, user_roles, users
    where entries.id = ${entryId} and tournaments.id = entries.tournament_id
      and user_roles.id = entries.user_role_id and users.id = user_roles.user_id
      and (
        ${districtId}::uuid is null
        or (entries.district_association_id = ${districtId}
          and entries.place is null and entries.score is null
          and tournaments.entry_deadline >= (now() at time zone 'Asia/Kolkata')::date)
      )
    returning user_roles.id as "roleId", concat_ws(', ', users.full_name, user_roles.member_id) as person,
      tournaments.name as tournament, entries.place, entries.score
  `;
  return (rows as RemovedEntry[])[0] ?? null;
}

export async function listTransport(sql: Sql, user: SessionUser, tournamentId: string) {
  const districtId = readDistrictLimit(user);
  return sql`
    select district_associations.name as district, transport.answers
    from transport join district_associations on district_associations.id = transport.district_association_id
    where transport.tournament_id = ${tournamentId}
      and (${districtId}::uuid is null or transport.district_association_id = ${districtId})
    order by district_associations.name
  `;
}

/** Saves how the officer's district travels. Changes are allowed until the tournament ends. */
export async function saveTransport(sql: Sql, districtId: string, tournamentId: string, answers: Answers) {
  const rows = await sql`
    insert into transport (tournament_id, district_association_id, answers)
    select id, ${districtId}, ${JSON.stringify(answers)}::jsonb from tournaments
    where id = ${tournamentId} and end_date >= (now() at time zone 'Asia/Kolkata')::date
    on conflict (tournament_id, district_association_id) do update
      set answers = excluded.answers, updated_at = now()
    returning tournament_id
  `;
  return rows.length > 0;
}

/** Tournaments in which this person is entered. */
export async function listOwnEntries(sql: Sql, userId: string) {
  return sql`
    select entries.id, tournaments.name, tournaments.level, tournaments.venue, tournaments.notes,
      tournaments.start_date::text as "startDate", tournaments.end_date::text as "endDate",
      tournaments.end_date < (now() at time zone 'Asia/Kolkata')::date as "isOver",
      user_roles.role, entries.category,
      case when tournaments.are_results_public then entries.place end as place,
      case when tournaments.are_results_public then entries.score end as score
    from entries
    join user_roles on user_roles.id = entries.user_role_id
    join tournaments on tournaments.id = entries.tournament_id
    where user_roles.user_id = ${userId}
    order by tournaments.start_date desc
    limit 20
  `;
}
