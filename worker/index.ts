// Runs only for /api/*, /account, /login and /register (see wrangler.jsonc). All other pages are plain files.
import { neon } from "@neondatabase/serverless";
import { clearAttempts, isOverAttempts } from "./attempts.ts";
import { verifyPassword } from "./password.ts";
import { decide, listPending, saveRegistration } from "./registrations.ts";
import { readCredentials, readDecision, readNetwork, readRegistration } from "./request.ts";
import { createSession, endSession, readSession } from "./session.ts";
import type { Sql } from "./session.ts";

type RateLimiter = {
  limit(options: { key: string }): Promise<{ success: boolean }>;
};

type Env = {
  DATABASE_URL: string;
  ASSETS: { fetch(request: Request): Promise<Response> };
  REQUEST_LIMIT: RateLimiter;
  LOGIN_LIMIT_BY_NETWORK: RateLimiter;
  LOGIN_LIMIT_BY_ACCOUNT: RateLimiter;
};

// Per network, every 15 minutes.
const MAX_LOGIN_TRIES = 8;
const MAX_REGISTRATIONS = 20;

const TOO_MANY = "Too many attempts. Please wait a minute and try again.";
const LOCKED = "Too many attempts. Please wait 15 minutes and try again.";
const FAILED = "Something went wrong. Please try again.";

function reply(status: number, body: object, headers: Record<string, string> = {}) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...headers,
    },
  });
}

/** Browsers always send Origin on POST. A different one means another site is calling. */
function isFromThisSite(request: Request) {
  return request.headers.get("origin") === new URL(request.url).origin;
}

/** Passwords and cookies must never travel unencrypted. Only local testing may use http. */
function isUnencrypted(url: URL) {
  return url.protocol === "http:" && url.hostname !== "localhost";
}

/** Shown only after a correct password, so it reveals nothing to strangers. */
function explainInactive(statuses: string[]) {
  if (statuses.includes("pending")) return "Your account is waiting for approval.";
  if (statuses.includes("rejected")) return "Your registration was not approved. Please contact the association.";
  return "Your account is not active. Please contact the association.";
}

async function isOverLimit(limiter: RateLimiter, key: string) {
  const { success } = await limiter.limit({ key });
  return !success;
}

async function logIn(request: Request, env: Env, sql: Sql) {
  const network = readNetwork(request);
  if (await isOverLimit(env.LOGIN_LIMIT_BY_NETWORK, network)) return reply(429, { message: TOO_MANY });

  const credentials = await readCredentials(request);
  if (!credentials) return reply(400, { message: "Enter your email or username and password." });
  const { login, password } = credentials;

  const rows = await sql`
    select users.id, users.password_hash,
      coalesce(array_agg(user_roles.status) filter (where user_roles.id is not null), '{}') as statuses
    from users
    left join user_roles on user_roles.user_id = users.id
    where users.email = ${login} or users.username = ${login}
    group by users.id
  `;
  const user = rows[0];
  // The id, so email and username share one count.
  const account = user?.id ?? login;
  // This one slows down guessing from many networks at once.
  if (await isOverLimit(env.LOGIN_LIMIT_BY_ACCOUNT, account)) return reply(429, { message: TOO_MANY });
  // The strict count is per network, so a stranger cannot lock the real owner out.
  const attemptKey = `login ${account} ${network}`;
  if (await isOverAttempts(sql, attemptKey, MAX_LOGIN_TRIES)) return reply(429, { message: LOCKED });

  const isCorrect = await verifyPassword(password, user?.password_hash);
  if (!isCorrect) return reply(401, { message: "Email, username or password is incorrect." });
  await clearAttempts(sql, attemptKey);
  if (!user.statuses.includes("active")) return reply(403, { message: explainInactive(user.statuses) });

  const cookie = await createSession(sql, request, user.id);
  return reply(200, { ok: true }, { "Set-Cookie": cookie });
}

async function register(request: Request, sql: Sql) {
  const registration = await readRegistration(request);
  if (typeof registration === "string") return reply(400, { message: registration });

  const attemptKey = `register ${readNetwork(request)}`;
  if (await isOverAttempts(sql, attemptKey, MAX_REGISTRATIONS)) return reply(429, { message: LOCKED });

  await saveRegistration(sql, registration);
  // The same answer for new and known emails, so nobody can find out who has an account.
  return reply(200, { ok: true });
}

async function handleRegistrations(request: Request, sql: Sql) {
  const user = await readSession(sql, request);
  if (!user) return reply(401, { message: "Please log in." });
  if (!user.roles.includes("admin")) return reply(403, { message: "Only an admin can do this." });
  if (request.method === "GET") return reply(200, { registrations: await listPending(sql) });

  const choice = await readDecision(request);
  if (!choice) return reply(400, { message: "Request not understood." });
  const isDecided = await decide(sql, choice.id, choice.decision, user.id);
  if (!isDecided) return reply(409, { message: "Someone has already decided on this one." });
  return reply(200, { ok: true });
}

async function logOut(request: Request, sql: Sql) {
  const cookie = await endSession(sql, request);
  return reply(200, { ok: true }, { "Set-Cookie": cookie });
}

async function showUser(request: Request, sql: Sql) {
  const user = await readSession(sql, request);
  if (!user) return reply(401, { message: "Please log in." });
  return reply(200, { fullName: user.fullName, roles: user.roles });
}

async function handleApi(request: Request, env: Env, sql: Sql) {
  const { pathname } = new URL(request.url);
  if (request.method === "POST" && !isFromThisSite(request)) {
    return reply(403, { message: "Request not allowed." });
  }
  switch (`${request.method} ${pathname}`) {
    case "GET /api/me":
      return showUser(request, sql);
    case "POST /api/login":
      return logIn(request, env, sql);
    case "POST /api/logout":
      return logOut(request, sql);
    case "POST /api/register":
      return register(request, sql);
    case "GET /api/registrations":
    case "POST /api/registrations":
      return handleRegistrations(request, sql);
    default:
      return reply(404, { message: "Not found." });
  }
}

async function servePrivatePage(request: Request, env: Env, sql: Sql) {
  const user = await readSession(sql, request);
  if (!user) return Response.redirect(new URL("/login", request.url).toString(), 302);

  const page = await env.ASSETS.fetch(request);
  const headers = new Headers(page.headers);
  headers.set("Cache-Control", "private, no-store");
  return new Response(page.body, { status: page.status, headers });
}

const worker = {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url);
    const isApi = url.pathname.startsWith("/api/");
    if (isUnencrypted(url)) {
      if (isApi) return reply(403, { message: "Please open this site with https." });
      url.protocol = "https:";
      return Response.redirect(url.toString(), 301);
    }
    // These pages are public. They pass through here only for the https check above.
    if (url.pathname === "/login" || url.pathname === "/register") return env.ASSETS.fetch(request);
    try {
      if (await isOverLimit(env.REQUEST_LIMIT, readNetwork(request))) return reply(429, { message: TOO_MANY });
      const sql = neon(env.DATABASE_URL);
      if (isApi) return await handleApi(request, env, sql);
      return await servePrivatePage(request, env, sql);
    } catch (error) {
      // A badly pasted database address is repeated in the driver's error, password included.
      const message = String(error).replaceAll(env.DATABASE_URL || "no address", "[database address]");
      console.error("request failed", message);
      if (isApi) return reply(500, { message: FAILED });
      return new Response(FAILED, { status: 500, headers: { "Cache-Control": "no-store" } });
    }
  },
};

export default worker;
