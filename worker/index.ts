// Runs only for /api/*, /account, /login and /register (see wrangler.jsonc).
// All other pages are plain files.
import { neon } from "@neondatabase/serverless";
import { adminRoutes } from "./admin-routes.ts";
import { authRoutes } from "./auth-routes.ts";
import { contentRoutes, servePublic } from "./content-routes.ts";
import { describeError, FAILED, isOverLimit, refuse, TOO_MANY } from "./http.ts";
import type { Context, Env, Routes } from "./http.ts";
import { publishEverything, recordNight } from "./health.ts";
import { healthRoutes } from "./health-routes.ts";
import { memberRoutes } from "./member-routes.ts";
import { passwordResetRoutes } from "./password-reset.ts";
import { checkPayments, returnFees } from "./payments.ts";
import { paymentRoutes, receiveMessage } from "./payment-routes.ts";
import { collectProblems, readWaiting, removeOldProblems, reportProblem } from "./problems.ts";
import type { Background } from "./problems.ts";
import { hasKeys, hasPayments } from "./razorpay.ts";
import { readNetwork } from "./request.ts";
import { readSession } from "./session.ts";
import { tournamentRoutes } from "./tournament-routes.ts";

const routes: Routes = {
  ...authRoutes, ...adminRoutes, ...memberRoutes, ...contentRoutes, ...tournamentRoutes, ...paymentRoutes, ...healthRoutes,
  ...passwordResetRoutes,
};

/** The payment window comes from Razorpay. Only the account page may load it. */
const RAZORPAY_SOURCES: Record<string, string> = {
  "script-src 'self'": "https://checkout.razorpay.com",
  "default-src 'self'": "https://*.razorpay.com",
};

/** Browsers always send Origin on POST. A different one means another site is calling. */
function isFromThisSite({ request, url }: Context) {
  return request.headers.get("origin") === url.origin;
}

/** Passwords and cookies must never travel unencrypted. Only local testing may use http. */
function isUnencrypted(url: URL) {
  return url.protocol === "http:" && url.hostname !== "localhost";
}

async function handleApi(context: Context) {
  const { request, url } = context;
  // Razorpay's server is not a browser and sends no Origin. Its signature is checked instead.
  if (request.method === "POST" && url.pathname === "/api/payment/webhook") return receiveMessage(context);
  // HEAD asks for the same answer as GET, without its text. The text is left out by Cloudflare.
  const method = request.method === "HEAD" ? "GET" : request.method;
  if (method !== "GET" && !isFromThisSite(context)) return refuse(403, "Request not allowed.");
  const route = `${method} ${url.pathname}`;
  if (!Object.hasOwn(routes, route)) return refuse(404, "Not found.");
  return routes[route](context);
}

function allowRazorpay(policy: string) {
  return Object.entries(RAZORPAY_SOURCES).reduce((text, [rule, source]) => {
    return text.replace(rule, `${rule} ${source}`);
  }, policy);
}

async function servePrivatePage({ request, env, sql }: Context) {
  const user = await readSession(sql, request, hasPayments(env));
  if (!user) return Response.redirect(new URL("/login", request.url).toString(), 302);

  const page = await env.ASSETS.fetch(request);
  const headers = new Headers(page.headers);
  headers.set("Cache-Control", "private, no-store");
  const policy = headers.get("Content-Security-Policy");
  if (policy && hasPayments(env)) headers.set("Content-Security-Policy", allowRazorpay(policy));
  return new Response(page.body, { status: page.status, headers });
}

/** Reading is tried twice, because a short break in the connection is the most common failure. */
async function answer(context: Context, isApi: boolean) {
  const handle = () => (isApi ? handleApi(context) : servePrivatePage(context));
  if (context.request.method !== "GET") return handle();
  return handle().catch(handle);
}

async function runNight(env: Env) {
  const sql = neon(env.DATABASE_URL);
  const steps = [
    // Otherwise nobody hears about a failure of the database until an admin opens the Health tab.
    () => readWaiting(sql, env.FILES),
    // After that, because it closes the problems with publishing that it repairs, also those that waited.
    () => publishEverything(sql, env),
    async () => hasKeys(env) && checkPayments(sql, env),
    // After that, because it may have found money of someone who was refused meanwhile. Also without keys: then it
    // reports every fee that is still due.
    () => returnFees(sql, env),
    () => removeOldProblems(sql),
    () => recordNight(sql, env.FILES),
  ];
  // One failure does not stop the others.
  for (const step of steps) {
    await step().catch((error) => reportProblem("nightly-failed", describeError(error, env)));
  }
}

const PUBLIC_REPORT_GAP_MS = 60_000;
let nextPublicReport = 0;

/**
 * Read by every visitor, so it must not touch the database or the limit per network. A broken storage is reported at
 * most once a minute, or each visitor would cause a write to the database.
 * ponytail: Cloudflare runs several copies of this code, and each one counts for itself.
 */
async function answerPublic(request: Request, url: URL, env: Env) {
  try {
    return await servePublic(request, url, env);
  } catch (error) {
    if (Date.now() >= nextPublicReport) {
      nextPublicReport = Date.now() + PUBLIC_REPORT_GAP_MS;
      reportProblem("request-failed", "published files:", describeError(error, env));
    }
    return refuse(500, FAILED);
  }
}

async function handleRequest(request: Request, env: Env, background: Background) {
  const url = new URL(request.url);
  const isApi = url.pathname.startsWith("/api/");
  if (isUnencrypted(url)) {
    if (isApi) return refuse(403, "Please open this site with https.");
    url.protocol = "https:";
    return Response.redirect(url.toString(), 301);
  }
  // These pages are public. They pass through here only for the https check above.
  if (/^\/(login|register|reset-password)(\/|$)/.test(url.pathname)) return env.ASSETS.fetch(request);
  try {
    const published = await answerPublic(request, url, env);
    if (published) return published;
    if (await isOverLimit(env.REQUEST_LIMIT, readNetwork(request))) return refuse(429, TOO_MANY);
    const context = { request, url, env, sql: neon(env.DATABASE_URL), background };
    return await answer(context, isApi);
  } catch (error) {
    const kind = url.pathname.startsWith("/api/payment") ? "payment-request" : "request-failed";
    reportProblem(kind, `${request.method} ${url.pathname}:`, describeError(error, env));
    if (isApi) return refuse(500, FAILED);
    return new Response(FAILED, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}

const worker = {
  /** Every night. Repairs what could not be published or confirmed during the day, and adds people who turned 18. */
  async scheduled(_event: unknown, env: Env, background: Background) {
    await collectProblems(env, background, () => runNight(env));
  },

  fetch(request: Request, env: Env, background: Background) {
    return collectProblems(env, background, () => handleRequest(request, env, background));
  },
};

export default worker;
