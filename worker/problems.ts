import { neon } from "@neondatabase/serverless";
import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";
import { browserProblems, urgentKinds } from "../src/lib/problems.ts";
import type { Problem, ProblemKind } from "../src/lib/problems.ts";
import type { Bucket } from "./files.ts";
import type { SessionUser, Sql } from "./session.ts";

type Found = { kind: ProblemKind; detail: string };
export type Background = { waitUntil(work: Promise<unknown>): void };
type Storage = { DATABASE_URL: string; FILES: Bucket };

const MAX_DETAIL_LENGTH = 500;
const MAX_SHOWN = 100;
/** After it was solved. */
const KEPT_DAYS = 90;
/** Open errors from browsers. Any member can cause them, and an old one helps nobody. No other open one is deleted. */
const BROWSER_KEPT_DAYS = 30;
/** Problems that could not be saved, because the database itself was down. */
const WAITING = "problems/";

// Each request has its own list, so the code that finds a problem needs no database at hand.
const currentWork = new AsyncLocalStorage<{ found: Found[]; address: string }>();

const HIDDEN = "[database address]";

/**
 * The database driver repeats a badly pasted address in its error, password included. Such an address may not look
 * like one, so the exact text is hidden too.
 */
export function hideAddress(text: string, address: string | undefined) {
  const hidden = address ? text.replaceAll(address, HIDDEN) : text;
  return hidden.replace(/postgres(ql)?:\/\/\S+/g, HIDDEN);
}

/** Notes a problem for the Health tab, and for the log at Cloudflare. */
export function reportProblem(kind: ProblemKind, ...parts: unknown[]) {
  const work = currentWork.getStore();
  const detail = hideAddress(parts.map(String).join(" "), work?.address).slice(0, MAX_DETAIL_LENGTH);
  console.error(kind, detail);
  work?.found.push({ kind, detail });
}

/**
 * Saves a problem before the answer is sent. For one that must not get lost: if this fails, the request fails, and
 * whoever sent it tries again.
 */
export async function saveProblemNow(sql: Sql, kind: ProblemKind, detail: string) {
  console.error(kind, detail);
  await addProblem(sql, { kind, detail });
}

/** Runs the work, and afterwards saves what it reported. The visitor does not wait for that. */
export async function collectProblems<Result>(env: Storage, background: Background, work: () => Promise<Result>) {
  const found: Found[] = [];
  try {
    return await currentWork.run({ found, address: env.DATABASE_URL }, work);
  } finally {
    if (found.length > 0) background.waitUntil(saveProblems(neon(env.DATABASE_URL), env.FILES, found));
  }
}

async function addProblem(sql: Sql, { kind, detail }: Found, time = new Date().toISOString()) {
  await sql`
    insert into problems (kind, detail, first_at, last_at) values (${kind}, ${detail}, ${time}, ${time})
    on conflict (kind, detail) where solved_at is null
    do update set count = problems.count + 1, last_at = greatest(problems.last_at, excluded.last_at)
  `;
}

export async function saveProblems(sql: Sql, bucket: Bucket, found: Found[]) {
  for (const problem of found) {
    try {
      await addProblem(sql, problem);
    } catch {
      await keepForLater(bucket, problem);
    }
  }
}

/** The same problem has the same name, so a long failure leaves a few small files and not thousands. */
async function keepForLater(bucket: Bucket, problem: Found) {
  const name = createHash("sha256").update(problem.kind + problem.detail).digest("hex");
  try {
    await bucket.put(`${WAITING}${name}.json`, JSON.stringify({ ...problem, time: new Date().toISOString() }));
  } catch (error) {
    console.error("problem was not saved", String(error));
  }
}

/** Brings in what waited while the database was down. */
export async function readWaiting(sql: Sql, bucket: Bucket) {
  const { objects } = await bucket.list({ prefix: WAITING });
  for (const { key } of objects) {
    const object = await bucket.get(key);
    if (!object) continue;
    const { time, ...problem } = JSON.parse(await new Response(object.body).text());
    await addProblem(sql, problem, time);
    await bucket.delete(key);
  }
}

/** Open ones first, then urgent ones, then the newest. */
export async function listProblems(sql: Sql) {
  const rows = await sql`
    select problems.id, kind, detail, count, first_at as "firstAt", last_at as "lastAt", solved_at as "solvedAt",
      users.full_name as "solvedBy"
    from problems left join users on users.id = problems.solved_by
    order by solved_at is not null, kind = any(${urgentKinds}::text[]) desc, last_at desc
    limit ${MAX_SHOWN}
  `;
  return rows as Problem[];
}

export async function countOpenProblems(sql: Sql) {
  const [{ count }] = await sql`select count(*)::int as count from problems where solved_at is null`;
  return Number(count);
}

/** If it happens again, it comes back as a new problem. */
export async function solveProblem(sql: Sql, user: SessionUser, id: string) {
  const rows = await sql`
    update problems set solved_at = now(), solved_by = ${user.id} where id = ${id} and solved_at is null returning id
  `;
  return rows.length > 0;
}

export async function solvePublishing(sql: Sql) {
  await sql`update problems set solved_at = now() where kind = 'publish-failed' and solved_at is null`;
}

/** Closes what the nightly check could not ask Razorpay before, and now could. "names" are parts of the details. */
export async function solvePaymentChecks(sql: Sql, names: string[]) {
  if (names.length === 0) return;
  await sql`
    update problems set solved_at = now()
    where kind in ('payment-check', 'refund-failed') and solved_at is null
      and exists (select 1 from unnest(${names}::text[]) as name where strpos(detail, name) > 0)
  `;
}

/**
 * Closes lines about orders that were settled another way since then, by a message from Razorpay or by the member
 * who looked again. The night asks about open orders only, so it would never close these.
 */
export async function solveSettledChecks(sql: Sql) {
  await sql`
    update problems set solved_at = now()
    where kind in ('payment-check', 'refund-failed') and solved_at is null and exists (
      select 1 from payments
      where (status in ('paid', 'refunded') and strpos(detail, 'order ' || order_id || ' ') > 0)
        or (status = 'refunded' and strpos(detail, 'refund of ' || payment_id || ' ') > 0)
    )
  `;
}

export async function removeOldProblems(sql: Sql) {
  await sql`
    delete from problems
    where solved_at < now() - make_interval(days => ${KEPT_DAYS})
      or (solved_at is null and kind = any(${[...browserProblems]}::text[])
        and last_at < now() - make_interval(days => ${BROWSER_KEPT_DAYS}))
  `;
}
