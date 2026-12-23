// Runs only for /api/*, /account, /login and /register (see wrangler.jsonc).
// All other pages are plain files.
import { neon } from "@neondatabase/serverless";
import { authRoutes } from "./auth-routes.ts";
import { publishContent, publishMembers, PublishError } from "./content.ts";
import { contentRoutes, servePublic } from "./content-routes.ts";
import { FAILED, isOverLimit, NOT_PUBLISHED, refuse, TOO_MANY } from "./http.ts";
import type { Context, Env, Routes } from "./http.ts";
import { memberRoutes } from "./member-routes.ts";
import { readNetwork } from "./request.ts";
import { publishResults } from "./results.ts";
import { readSession } from "./session.ts";
import { tournamentRoutes } from "./tournament-routes.ts";

const routes: Routes = { ...authRoutes, ...memberRoutes, ...contentRoutes, ...tournamentRoutes };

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
  if (request.method !== "GET" && !isFromThisSite(context)) return refuse(403, "Request not allowed.");
  const route = `${request.method} ${url.pathname}`;
  if (!Object.hasOwn(routes, route)) return refuse(404, "Not found.");
  return routes[route](context);
}

async function servePrivatePage({ request, env, sql }: Context) {
  const user = await readSession(sql, request);
  if (!user) return Response.redirect(new URL("/login", request.url).toString(), 302);

  const page = await env.ASSETS.fetch(request);
  const headers = new Headers(page.headers);
  headers.set("Cache-Control", "private, no-store");
  return new Response(page.body, { status: page.status, headers });
}

// A badly pasted database address is repeated in the driver's error, password included.
function describeError(error: unknown, env: Env) {
  return String(error).replaceAll(env.DATABASE_URL || "no address", "[database address]");
}

const worker = {
  /** Every night. Repairs what could not be published during the day, and adds people who turned 18. */
  async scheduled(_event: unknown, env: Env) {
    const sql = neon(env.DATABASE_URL);
    const publishers = [publishContent, publishMembers, publishResults];
    const results = await Promise.allSettled(publishers.map((publishFile) => publishFile(sql, env.FILES)));
    for (const result of results) {
      if (result.status === "rejected") console.error("nightly publish failed", describeError(result.reason, env));
    }
  },

  async fetch(request: Request, env: Env) {
    const url = new URL(request.url);
    const isApi = url.pathname.startsWith("/api/");
    if (isUnencrypted(url)) {
      if (isApi) return refuse(403, "Please open this site with https.");
      url.protocol = "https:";
      return Response.redirect(url.toString(), 301);
    }
    // These pages are public. They pass through here only for the https check above.
    if (/^\/(login|register)(\/|$)/.test(url.pathname)) return env.ASSETS.fetch(request);
    try {
      // Read by every visitor, so it must not touch the database or the limit per network.
      const published = await servePublic(request, url, env);
      if (published) return published;
      if (await isOverLimit(env.REQUEST_LIMIT, readNetwork(request))) return refuse(429, TOO_MANY);
      const context = { request, url, env, sql: neon(env.DATABASE_URL) };
      if (isApi) return await handleApi(context);
      return await servePrivatePage(context);
    } catch (error) {
      console.error("request failed", describeError(error, env));
      if (error instanceof PublishError) return refuse(500, NOT_PUBLISHED);
      if (isApi) return refuse(500, FAILED);
      return new Response(FAILED, { status: 500, headers: { "Cache-Control": "no-store" } });
    }
  },
};

export default worker;
