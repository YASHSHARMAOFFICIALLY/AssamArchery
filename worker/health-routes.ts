import { browserProblems } from "../src/lib/problems.ts";
import type { Health } from "../src/lib/problems.ts";
import { recordActivity } from "./activity.ts";
import { isOverAttempts } from "./attempts.ts";
import { listStoppedPayments, readNumbers, runChecks } from "./health.ts";
import { anyone, forUsers, isAdmin, LOCKED, refuse, reply } from "./http.ts";
import type { Routes } from "./http.ts";
import { listProblems, readWaiting, reportProblem, solveProblem } from "./problems.ts";
import { cleanLine, isId, readFields } from "./request.ts";

// Per person, every 15 minutes. A broken page may repeat its error without end.
const MAX_REPORTS = 10;

const showHealth = forUsers(isAdmin, async ({ env, sql }) => {
  // A broken storage must not hide everything else on this page. The check below names the reason.
  await readWaiting(sql, env.FILES).catch((error) => console.error("waiting problems not read", String(error)));
  const [checks, numbers, problems, stoppedPayments] = await Promise.all([
    runChecks(sql, env), readNumbers(sql), listProblems(sql), listStoppedPayments(sql),
  ]);
  const health: Health = { checks, numbers, problems, stoppedPayments };
  return reply(200, health);
});

const solve = forUsers(isAdmin, async ({ request, sql }, user) => {
  const { id } = await readFields(request);
  const isSolved = isId(id) && await solveProblem(sql, user, id);
  if (!isSolved) return refuse(409, "This was already marked as solved.");
  await recordActivity(sql, user, "Marked a problem as solved", "Website health");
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
  "POST /api/problem": reportFromBrowser,
};
