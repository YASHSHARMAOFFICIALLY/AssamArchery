// Runs only for /api/*, /account and /login (see wrangler.jsonc). All other pages are plain files.
import { neon } from "@neondatabase/serverless";
import { verifyPassword } from "./password.ts";
import { readCredentials, readNetwork } from "./request.ts";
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
  LOGIN_LIMIT_BY_ACCOUNT_AND_NETWORK: RateLimiter;
  LOGIN_LIMIT_BY_ACCOUNT: RateLimiter;
};

const TOO_MANY = "Too many attempts. Please wait a minute and try again.";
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

/**
 * The strict limit counts one network's tries on one account, so a stranger cannot lock
 * the real owner out. The looser account limit slows down guessing from many networks.
 */
async function isGuessing(env: Env, network: string, account: string) {
  if (await isOverLimit(env.LOGIN_LIMIT_BY_ACCOUNT_AND_NETWORK, `${account} ${network}`)) return true;
  return isOverLimit(env.LOGIN_LIMIT_BY_ACCOUNT, account);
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
  if (await isGuessing(env, network, user?.id ?? login)) return reply(429, { message: TOO_MANY });

  const isCorrect = await verifyPassword(password, user?.password_hash);
  if (!isCorrect) return reply(401, { message: "Email, username or password is incorrect." });
  if (!user.statuses.includes("active")) return reply(403, { message: explainInactive(user.statuses) });

  const cookie = await createSession(sql, request, user.id);
  return reply(200, { ok: true }, { "Set-Cookie": cookie });
}

async function handleApi(request: Request, env: Env, sql: Sql) {
  const { pathname } = new URL(request.url);
  const route = `${request.method} ${pathname}`;

  if (route === "GET /api/me") {
    const user = await readSession(sql, request);
    if (!user) return reply(401, { message: "Please log in." });
    return reply(200, { fullName: user.fullName, roles: user.roles });
  }
  if (route === "POST /api/login" || route === "POST /api/logout") {
    if (!isFromThisSite(request)) return reply(403, { message: "Request not allowed." });
    if (pathname === "/api/login") return logIn(request, env, sql);
    const cookie = await endSession(sql, request);
    return reply(200, { ok: true }, { "Set-Cookie": cookie });
  }
  return reply(404, { message: "Not found." });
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
    // The login page is public. It passes through here only for the https check above.
    if (url.pathname === "/login") return env.ASSETS.fetch(request);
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
