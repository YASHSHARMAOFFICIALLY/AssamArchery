import { createHash } from "node:crypto";
import type { Sql } from "./session.ts";

const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");

/** Counts one more try and says whether it is over the limit. Counts restart after 15 minutes. */
export async function isOverAttempts(sql: Sql, key: string, limit: number) {
  const [, rows] = await sql.transaction([
    sql`delete from attempts where started_at < now() - interval '15 minutes'`,
    sql`insert into attempts (key_hash, count) values (${hashKey(key)}, 1)
        on conflict (key_hash) do update set count = attempts.count + 1
        returning count`,
  ]);
  return rows[0].count > limit;
}

export async function clearAttempts(sql: Sql, key: string) {
  await sql`delete from attempts where key_hash = ${hashKey(key)}`;
}
