import { browserProblems } from "../src/lib/problems.ts";
import type { Health, HealthCheck } from "../src/lib/problems.ts";
import { recordActivity } from "./activity.ts";
import { isOverAttempts } from "./attempts.ts";
import { listStoppedPayments, publishEverything, readNumbers, runChecks } from "./health.ts";
import { anyone, describeError, forUsers, isAdmin, LOCKED, refuse, reply } from "./http.ts";
import type { Routes } from "./http.ts";
import { countOpenProblems, listProblems, readWaiting, reportProblem, solveProblem } from "./problems.ts";
import { closeReturnedFee } from "./payments.ts";
import { hasPayments } from "./razorpay.ts";
import { cleanLine, isId, readFields } from "./request.ts";

// Per person, every 15 minutes. A broken page may repeat its error without end.
const MAX_REPORTS = 10;

const showHealth = forUsers(isAdmin, async ({ env, sql }) => {
  // A broken storage must not hide everything else on this page. The check below names the reason.
  await readWaiting(sql, env.FILES).catch((error) => {
    console.error("waiting problems not read", describeError(error, env));
  });
  const failed: HealthCheck[] = [];
  /** One part that cannot be read must not hide the others. */
  async function readPart<Part>(name: string, part: Promise<Part>) {
    try {
      return await part;
    } catch (error) {
      failed.push({ name, state: "bad", text: "Could not be read.", detail: describeError(error, env) });
      return null;
    }
  }
  const [checks, numbers, problems, openProblems, stoppedPayments] = await Promise.all([
    runChecks(sql, env),
    readPart("Numbers", readNumbers(sql, hasPayments(env))),
    readPart("List of problems", listProblems(sql)),
    readPart("Number of problems", countOpenProblems(sql)),
    readPart("Payments not finished", listStoppedPayments(sql)),
  ]);
  const health: Health = { checks: [...checks, ...failed], numbers, problems, openProblems, stoppedPayments };
  return reply(200, health);
});

const solve = forUsers(isAdmin, async ({ request, sql }, user) => {
  const { id } = await readFields(request);
  const isSolved = isId(id) && await solveProblem(sql, user, id);
  if (!isSolved) return refuse(409, "This was already marked as solved.");
  await recordActivity(sql, user, "Marked a problem as solved", "Website health");
  return reply(200, { ok: true });
});

/** The office returned a fee by bank transfer, because Razorpay could not. */
const closeFee = forUsers(isAdmin, async ({ request, sql }, user) => {
  const { id } = await readFields(request);
  const paymentId = isId(id) ? await closeReturnedFee(sql, id) : null;
  if (!paymentId) return refuse(409, "This fee is no longer waiting to be returned.");
  await recordActivity(sql, user, "Returned a fee without Razorpay", paymentId);
  return reply(200, { ok: true });
});

const publishAgain = forUsers(isAdmin, async ({ env, sql }, user) => {
  const warning = await publishEverything(sql, env);
  if (warning) return refuse(503, "The public pages could not be updated. Press Check again to see the exact reason.");
  await recordActivity(sql, user, "Published everything again", "Website");
  return reply(200, { ok: true });
});

/** An error in the browser of someone who is logged in. */
const reportFromBrowser = forUsers(anyone, async ({ request, sql }, user) => {
  if (await isOverAttempts(sql, `problem ${user.id}`, MAX_REPORTS)) return refuse(429, LOCKED);
  const { kind, detail } = await readFields(request);
  const known = browserProblems.find((name) => name === kind);
  const text = cleanLine(detail, 300);
  if (!known || !text) return refuse(400, "Request not understood.");
  reportProblem(known, text);
  return reply(200, { ok: true });
});

export const healthRoutes: Routes = {
  "GET /api/health": showHealth,
  "POST /api/health/solve": solve,
  "POST /api/health/returned": closeFee,
  "POST /api/health/publish": publishAgain,
  "POST /api/problem": reportFromBrowser,
};
