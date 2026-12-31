import type { HealthCheck, HealthNumber, StoppedPayment } from "../src/lib/problems.ts";
import { publishContent, publishMembers } from "./content.ts";
import type { Bucket } from "./files.ts";
import { describeError, tryPublish } from "./http.ts";
import type { Env } from "./http.ts";
import { solvePublishing } from "./problems.ts";
import { isReady } from "./payments.ts";
import { checkKeys, hasKeys, hasPayments } from "./razorpay.ts";
import { publishResults } from "./results.ts";
import type { Sql } from "./session.ts";

const MEGABYTE = 1_000_000;
/** What the free plan of Neon allows. */
const DATABASE_LIMIT_MB = 1000;
const DATABASE_WARNING_MB = 800;
const NIGHT_IS_LATE_HOURS = 26;
const STOPPED_DAYS = 30;

/** Runs one test. A failure is an answer too, with the exact reason. */
async function test(env: Env, name: string, badText: string, run: () => Promise<Omit<HealthCheck, "name">>) {
  try {
    return { name, ...await run() };
  } catch (error) {
    return { name, state: "bad" as const, text: badText, detail: describeError(error, env) };
  }
}

async function testDatabase(sql: Sql): Promise<Omit<HealthCheck, "name">> {
  const start = Date.now();
  const [{ bytes }] = await sql`select pg_database_size(current_database())::float8 as bytes`;
  const megabytes = Math.round(Number(bytes) / MEGABYTE);
  const text = `Answers in ${Date.now() - start} ms. ${megabytes} MB of ${DATABASE_LIMIT_MB} MB used.`;
  if (megabytes < DATABASE_WARNING_MB) return { state: "good", text };
  return { state: "bad", text: `${text} It is almost full: new registrations will soon fail. A larger plan is needed.` };
}

async function testStorage(bucket: Bucket): Promise<Omit<HealthCheck, "name">> {
  await bucket.list({ prefix: "public/", limit: 1 });
  return { state: "good", text: "Photos and documents can be read." };
}

async function testRazorpay(env: Env): Promise<Omit<HealthCheck, "name">> {
  if (!hasKeys(env)) return { state: "off", text: "Switched off. Members cannot pay online yet, and need not pay." };
  await checkKeys(env);
  if (!hasPayments(env)) {
    return { state: "off", text: "The yearly fee is switched off. Razorpay still answers, so refunds work." };
  }
  const isTest = env.RAZORPAY_KEY_ID.startsWith("rzp_test");
  return { state: "good", text: isTest ? "Works, with test keys. No real money moves." : "Razorpay answers and accepts our keys." };
}

/**
 * No night was ever recorded. That is normal on the first day after file 014 made the table, and on a new site that
 * was set up slowly: there, nobody has done anything yet.
 */
async function testFirstNight(sql: Sql): Promise<Omit<HealthCheck, "name">> {
  const [{ isLate }] = await sql`
    select exists (
      select 1 from migrations
      where name = '014-health.sql' and applied_at < now() - make_interval(hours => ${NIGHT_IS_LATE_HOURS})
    ) and exists (
      select 1 from activity where created_at < now() - make_interval(hours => ${NIGHT_IS_LATE_HOURS})
    ) as "isLate"
  `;
  if (!isLate) return { state: "waiting", text: "Has not run yet. It runs every night at 2:00." };
  return { state: "bad", text: "Has never run. It should run every night at 2:00. Tell the person who looks after the website." };
}

async function testNight(sql: Sql): Promise<Omit<HealthCheck, "name">> {
  const [last] = await sql`
    select to_char(finished_at at time zone 'Asia/Kolkata', 'DD Mon YYYY, HH24:MI') as time,
      finished_at < now() - make_interval(hours => ${NIGHT_IS_LATE_HOURS}) as "isLate"
    from nightly_runs order by day desc limit 1
  `;
  if (!last) return testFirstNight(sql);
  const text = `Last finished on ${last.time}.`;
  if (!last.isLate) return { state: "good", text };
  return { state: "bad", text: `${text} It should run every night at 2:00. Tell the person who looks after the website.` };
}

export function runChecks(sql: Sql, env: Env): Promise<HealthCheck[]> {
  return Promise.all([
    test(env, "Database", "Does not answer. Nobody can log in or register.", () => testDatabase(sql)),
    test(env, "Photos and documents", "The storage does not answer.", () => testStorage(env.FILES)),
    test(env, "Online payment (Razorpay)", "Members cannot pay now.", () => testRazorpay(env)),
    test(env, "Nightly job", "Could not be read.", () => testNight(sql)),
  ]);
}

const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN")}`;

export async function readNumbers(sql: Sql, hasFee: boolean): Promise<HealthNumber[]> {
  const [row] = await sql`
    with days as (
      select date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata' as today,
        date_trunc('year', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata' as this_year
    ), roles as (
      select status, created_at, ${isReady(sql, hasFee)} as is_ready from user_roles where role not in ('admin', 'district_association')
    )
    select
      (select count(*) from roles where status = 'active')::int as approved,
      (select count(*) from roles where is_ready)::int as waiting,
      (select count(*) from roles where status = 'pending' and not is_ready)::int as "firstFee",
      (select coalesce(extract(day from now() - min(created_at)), 0) from roles where is_ready)::int as "longestWait",
      (select count(*) from roles, days where created_at >= today)::int as "newToday",
      (select count(*) from roles where created_at >= now() - interval '7 days')::int as "newWeek",
      (select count(*) from users, days where last_login_at >= today)::int as "loginsToday",
      (select count(distinct user_id) from sessions where expires_at > now())::int as "loggedIn",
      (select count(*) from tournaments where end_date >= (now() at time zone 'Asia/Kolkata')::date)::int as tournaments,
      (select count(*) from content)::int as published,
      (select count(*) from payments, days where status = 'paid' and paid_at >= today)::int as "paidToday",
      (select count(*) from payments, days where status = 'paid' and paid_at >= this_year)::int as "paidYear",
      (select coalesce(sum(amount), 0) from payments, days where status = 'paid' and paid_at >= this_year)::int as "paiseYear",
      (select count(*) from payments, days where status = 'refunded' and paid_at >= this_year)::int as refunded,
      (select file_count from nightly_runs order by day desc limit 1) as files,
      (select file_bytes::float8 from nightly_runs order by day desc limit 1) as "fileBytes"
  `;
  const files = row.files === null ? "Counted tonight" : `${row.files} (${Math.round(row.fileBytes / MEGABYTE)} MB)`;
  const numbers: [string, string | number][] = [
    ["Approved registrations", row.approved],
    ["Waiting for approval", row.waiting],
    ["Longest wait, in days", row.longestWait],
    ...(hasFee ? [["New, fee not paid", row.firstFee] satisfies [string, number]] : []),
    ["New registrations today", row.newToday],
    ["New in the last 7 days", row.newWeek],
    ["People who logged in today", row.loginsToday],
    ["People logged in now", row.loggedIn],
    ["Tournaments now or coming", row.tournaments],
    ["Items on the website", row.published],
    ["Stored files", files],
    ["Payments today", row.paidToday],
    ["Payments this year", `${row.paidYear} (${rupees(row.paiseYear)})`],
    ["Refunds this year", row.refunded],
  ];
  return numbers.map(([label, value]) => ({ label, value: String(value) }));
}

/**
 * Payments that members started and did not finish, with the reason of the bank if there was one. Only of people who
 * can still pay: the same as findPayer in payment-routes.ts.
 */
export async function listStoppedPayments(sql: Sql) {
  const rows = await sql`
    select payments.id, amount, opened_at as "openedAt", last_failure as reason,
      -- Someone who is not approved yet has no number. The search of the Members tab finds the registration too.
      coalesce(user_roles.member_id, user_role_id::text) as "memberId"
    from payments join user_roles on user_roles.id = user_role_id
    where payments.status = 'open' and user_roles.status in ('pending', 'active')
      and opened_at > now() - make_interval(days => ${STOPPED_DAYS})
    order by last_failure is null, opened_at desc limit 50
  `;
  return rows as StoppedPayment[];
}

/** Writes every public list again. Every night, and when an admin asks for it. Returns a warning if one failed. */
export async function publishEverything(sql: Sql, env: Env) {
  const publishers = [publishContent, publishMembers, publishResults];
  const warning = await tryPublish(env, ...publishers.map((publishFile) => publishFile(sql, env.FILES)));
  if (!warning) await solvePublishing(sql);
  return warning;
}

/** Written at the end of the nightly job, so a missing row means that it did not finish. */
export async function recordNight(sql: Sql, bucket: Bucket) {
  let count = 0;
  let bytes = 0;
  let cursor: string | undefined;
  do {
    const page = await bucket.list({ cursor });
    count += page.objects.length;
    bytes += page.objects.reduce((sum, { size }) => sum + size, 0);
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  await sql`
    insert into nightly_runs (day, file_count, file_bytes)
    values ((now() at time zone 'Asia/Kolkata')::date, ${count}, ${bytes})
    on conflict (day) do update
      set finished_at = now(), file_count = excluded.file_count, file_bytes = excluded.file_bytes
  `;
}
