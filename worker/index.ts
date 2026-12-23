// Runs only for /api/* and /account* (see wrangler.jsonc). All other pages are plain files.
import { neon } from "@neondatabase/serverless";
import { verifyPassword } from "./password.ts";
import { createSession, endSession, readSession } from "./session.ts";
import type { Sql } from "./session.ts";

type RateLimiter = {
  limit(options: { key: string }): Promise<{ success: boolean }>;
};

type Env = {
  DATABASE_URL: string;
  ASSETS: { fetch(request: Request): Promise<Response> };
  LOGIN_LIMIT_BY_IP: RateLimiter;
  LOGIN_LIMIT_BY_ACCOUNT: RateLimiter;
};

const MAX_BODY_LENGTH = 2000;
const MAX_PASSWORD_LENGTH = 200;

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

async function readCredentials(request: Request) {
  const text = await request.text();
  if (text.length > MAX_BODY_LENGTH) return null;
  try {
    const { login, password } = JSON.parse(text);
    if (typeof login !== "string" || typeof password !== "string") return null;
    if (!login.trim() || !password || password.length > MAX_PASSWORD_LENGTH) return null;
    return { login: login.trim().toLowerCase(), password };
  } catch {
    return null;
  }
}

async function isRateLimited(env: Env, request: Request, login: string) {
  const ip = request.headers.get("cf-connecting-ip") ?? "local";
  const [byIp, byAccount] = await Promise.all([
    env.LOGIN_LIMIT_BY_IP.limit({ key: ip }),
    env.LOGIN_LIMIT_BY_ACCOUNT.limit({ key: login }),
  ]);
  return !byIp.success || !byAccount.success;
}

/** Shown only after a correct password, so it reveals nothing to strangers. */
function explainInactive(statuses: string[]) {
  if (statuses.includes("pending")) return "Your account is waiting for approval.";
  if (statuses.includes("rejected")) return "Your registration was not approved. Please contact the association.";
  return "Your account is not active. Please contact the association.";
}

async function logIn(request: Request, env: Env, sql: Sql) {
  const credentials = await readCredentials(request);
  if (!credentials) return reply(400, { message: "Enter your email or username and password." });
  const { login, password } = credentials;

  if (await isRateLimited(env, request, login)) {
    return reply(429, { message: "Too many attempts. Please wait a minute and try again." });
  }

  const rows = await sql`
    select users.id, users.password_hash,
      coalesce(array_agg(user_roles.status) filter (where user_roles.id is not null), '{}') as statuses
    from users
    left join user_roles on user_roles.user_id = users.id
    where users.email = ${login} or users.username = ${login}
    group by users.id
  `;
  const user = rows[0];
  const isCorrect = await verifyPassword(password, user?.password_hash);
  if (!isCorrect) return reply(401, { message: "Email, username or password is incorrect." });
  if (!user.statuses.includes("active")) return reply(403, { message: explainInactive(user.statuses) });

  const cookie = await createSession(sql, user.id);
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
    const isApi = new URL(request.url).pathname.startsWith("/api/");
    try {
      const sql = neon(env.DATABASE_URL);
      if (isApi) return await handleApi(request, env, sql);
      return await servePrivatePage(request, env, sql);
    } catch (error) {
      console.error("request failed", error instanceof Error ? error.message : error);
      return reply(500, { message: "Something went wrong. Please try again." });
    }
  },
};

export default worker;
