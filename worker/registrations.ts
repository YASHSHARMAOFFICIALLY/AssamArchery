import { hashPassword } from "./password.ts";
import type { Registration } from "./request.ts";
import type { Sql } from "./session.ts";

/**
 * Saves a registration that waits for approval. An email that is already in use is left
 * unchanged, unless every earlier registration for it was rejected: then it may try again.
 */
export async function saveRegistration(sql: Sql, { fullName, email, password, role }: Registration) {
  const passwordHash = await hashPassword(password);
  await sql`
    with applicant as (
      insert into users (email, full_name, password_hash)
      values (${email}, ${fullName}, ${passwordHash})
      on conflict (email) do update
        set full_name = excluded.full_name, password_hash = excluded.password_hash
        where not exists (
          select 1 from user_roles where user_id = users.id and status <> 'rejected'
        )
      returning id
    )
    insert into user_roles (user_id, role)
    select id, ${role} from applicant
    on conflict (user_id, role) do update
      set status = 'pending', reviewed_by = null, reviewed_at = null, created_at = now()
  `;
}

export async function listPending(sql: Sql) {
  return sql`
    select user_roles.id, users.full_name as "fullName", users.email, user_roles.role,
      user_roles.created_at as "createdAt"
    from user_roles
    join users on users.id = user_roles.user_id
    where user_roles.status = 'pending'
    order by user_roles.created_at
    limit 100
  `;
}

/** Returns false when someone else has already decided. */
export async function decide(sql: Sql, id: string, decision: "active" | "rejected", adminId: string) {
  const rows = await sql`
    update user_roles
    set status = ${decision}, reviewed_by = ${adminId}, reviewed_at = now()
    where id = ${id} and status = 'pending'
    returning id
  `;
  return rows.length > 0;
}
