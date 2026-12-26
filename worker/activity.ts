import { reportProblem } from "./problems.ts";
import type { SessionUser, Sql } from "./session.ts";

const MAX_SUBJECT_LENGTH = 200;
const NEWEST = 100;

/** Members can change their own photo and category often. That must not push other lines off the list. */
const OWN_CHANGE = "Changed own %";
const OWN_CHANGES_SHOWN = 3;

/**
 * Records who did what. The work itself is already saved, so a failure here must not undo or hide it.
 * A subject with a person's name needs the id of the registration or the person. See deleteMember.
 */
export async function recordActivity(
  sql: Sql, user: SessionUser, action: string, subject: string, subjectId: string | null = null,
) {
  try {
    await sql`
      insert into activity (user_id, action, subject, subject_id)
      values (${user.id}, ${action}, ${subject.slice(0, MAX_SUBJECT_LENGTH)}, ${subjectId})
    `;
  } catch (error) {
    reportProblem("activity-missing", action, (error as Error).name);
  }
}

export async function listActivity(sql: Sql) {
  return sql`
    with own_changes as (
      select id, row_number() over (partition by user_id order by created_at desc, id desc) as newest
      from activity where action like ${OWN_CHANGE}
    )
    select activity.id::text, action, subject, activity.created_at as "createdAt",
      coalesce(users.full_name, 'Deleted account') as "by"
    from activity
    left join users on users.id = activity.user_id
    left join own_changes on own_changes.id = activity.id
    where coalesce(own_changes.newest, 1) <= ${OWN_CHANGES_SHOWN}
    order by activity.created_at desc, activity.id desc
    limit ${NEWEST}
  `;
}
