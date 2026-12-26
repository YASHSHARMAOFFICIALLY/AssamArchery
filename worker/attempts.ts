import { createHash } from "node:crypto";
import type { Sql } from "./session.ts";

const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");

/**
 * Wrong passwords are counted for each person and network. The stored password is a part of the name, so a new
 * password starts new counts on every network.
 */
export const loginKey = (account: string, network: string, passwordHash = "") => {
  return `login ${account} ${network} ${passwordHash}`;
};

/** Counts one more try and says whether it is over the limit. The count restarts after "minutes". */
export async function isOverAttempts(sql: Sql, key: string, limit: number, minutes = 15) {
  const [, rows] = await sql.transaction([
    sql`delete from attempts where expires_at < now()`,
    sql`insert into attempts (key_hash, count, expires_at)
        values (${hashKey(key)}, 1, now() + make_interval(mins => ${minutes}))
        on conflict (key_hash) do update set count = attempts.count + 1
        returning count`,
  ]);
  return rows[0].count > limit;
}

export async function clearAttempts(sql: Sql, key: string) {
  await sql`delete from attempts where key_hash = ${hashKey(key)}`;
}
