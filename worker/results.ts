import type { SavedResult } from "../src/lib/results.ts";
import { publish } from "./content.ts";
import type { Bucket } from "./files.ts";
import type { Sql } from "./session.ts";

export const RESULTS_FILE = "public/results.json";

/**
 * Saves places and scores of archers. If one of them does not belong to this tournament, or it has
 * not started, nothing is saved and the answer is false.
 */
export async function saveResults(sql: Sql, tournamentId: string, results: SavedResult[]) {
  const rows = await sql`
    with sent as (
      select * from jsonb_to_recordset(${JSON.stringify(results)}::jsonb)
        as sent ("entryId" uuid, place int, score int)
    ),
    fitting as (
      select entries.id, sent.place, sent.score,
        sent.place is null and sent.score is null as is_empty,
        user_roles.details->>'playingCategory' as category,
        user_roles.details->>'gender' as gender,
        district_associations.name as district
      from sent
      join entries on entries.id = sent."entryId"
      join tournaments on tournaments.id = entries.tournament_id
      join user_roles on user_roles.id = entries.user_role_id
      left join district_associations on district_associations.id = user_roles.district_association_id
      where tournaments.id = ${tournamentId} and user_roles.role = 'archer'
        and tournaments.start_date <= (now() at time zone 'Asia/Kolkata')::date
    )
    update entries
    set place = fitting.place, score = fitting.score,
      result_category = case when not is_empty then coalesce(result_category, fitting.category) end,
      result_gender = case when not is_empty then coalesce(result_gender, fitting.gender) end,
      result_district = case when not is_empty then coalesce(result_district, fitting.district) end
    from fitting
    where entries.id = fitting.id and (select count(*) from fitting) = ${results.length}
    returning entries.id
  `;
  return rows.length === results.length;
}

/** Shows or hides the results. Returns the tournament's name, or null if it has no results to show. */
export async function setResultsPublic(sql: Sql, tournamentId: string, isPublic: boolean): Promise<string | null> {
  const rows = await sql`
    update tournaments set are_results_public = ${isPublic}
    where id = ${tournamentId} and (not ${isPublic}::boolean or exists (
      select 1 from entries
      where tournament_id = ${tournamentId} and (place is not null or score is not null)
    ))
    returning name
  `;
  return rows[0]?.name ?? null;
}

/**
 * Writes the public results into one file, which visitors read instead of the database.
 * ponytail: holds every tournament. Split it by year if it grows past about 1 MB.
 */
export function publishResults(sql: Sql, bucket: Bucket) {
  return publish(bucket, RESULTS_FILE, () => readPublicResults(sql));
}

/** The names of people under 18, or without a birth date, never leave the server. */
async function readPublicResults(sql: Sql) {
  const tournaments = await sql`
    select tournaments.id, tournaments.name, level, venue,
      start_date::text as "startDate", end_date::text as "endDate",
      jsonb_agg(
        jsonb_build_object(
          'place', place,
          'score', score,
          'category', result_category,
          'gender', result_gender,
          'district', result_district,
          'fullName', case
            when (user_roles.details->>'dob')::date <= current_date - interval '18 years' then users.full_name
          end
        )
        order by place nulls last, score desc nulls last, users.full_name
      ) as results
    from tournaments
    join entries on entries.tournament_id = tournaments.id
    join user_roles on user_roles.id = entries.user_role_id
    join users on users.id = user_roles.user_id
    where are_results_public and (place is not null or score is not null)
    group by tournaments.id
    order by start_date desc, tournaments.name
  `;
  return { tournaments };
}
