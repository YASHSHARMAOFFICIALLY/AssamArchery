// After a release: completes the entries that the old code made between the database change and the
// upload. It does the same as db/008-entry-details.sql. Safe to run again.
//
//   node --env-file=.prod.vars scripts/fill-entries.mjs
import { neon } from "@neondatabase/serverless";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is missing. Use --env-file.");
const sql = neon(process.env.DATABASE_URL);

const filled = await sql`
  update entries
  set category = coalesce(entries.category, result_category, details->>'playingCategory'),
    gender = coalesce(entries.gender, result_gender, details->>'gender'),
    district_association_id = coalesce(
      (select id from district_associations where name = result_district),
      user_roles.district_association_id
    )
  from user_roles
  where user_roles.id = entries.user_role_id and entries.district_association_id is null
    and (user_roles.district_association_id is not null or result_district is not null)
  returning entries.id
`;
console.log(`entries completed: ${filled.length}`);
