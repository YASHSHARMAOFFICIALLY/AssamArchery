import type { SessionUser, Sql } from "./session.ts";

const MAX_SUBJECT_LENGTH = 200;
const NEWEST = 100;

/** Records who did what. The work itself is already saved, so a failure here must not undo or hide it. */
export async function recordActivity(sql: Sql, user: SessionUser, action: string, subject: string) {
  try {
    await sql`
      insert into activity (user_id, action, subject)
      values (${user.id}, ${action}, ${subject.slice(0, MAX_SUBJECT_LENGTH)})
    `;
  } catch (error) {
    console.error("activity was not recorded", action, String((error as Error).name));
  }
}

export async function listActivity(sql: Sql) {
  return sql`
    select activity.id::text, action, subject, activity.created_at as "createdAt",
      coalesce(users.full_name, 'Deleted account') as "by"
    from activity left join users on users.id = activity.user_id
    order by activity.created_at desc, activity.id desc
    limit ${NEWEST}
  `;
}
