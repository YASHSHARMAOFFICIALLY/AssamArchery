// Runs only for /api/*, /account, /login and /register (see wrangler.jsonc).
// All other pages are plain files.
import { neon } from "@neondatabase/serverless";
import { authRoutes } from "./auth-routes.ts";
import { publishContent, publishMembers } from "./content.ts";
import { contentRoutes, servePublic } from "./content-routes.ts";
import { describeError, FAILED, isOverLimit, refuse, TOO_MANY, tryPublish } from "./http.ts";
import type { Context, Env, Routes } from "./http.ts";
import { memberRoutes } from "./member-routes.ts";
import { checkOpenPayments } from "./payments.ts";
import { paymentRoutes, receiveMessage } from "./payment-routes.ts";
import { hasPayments } from "./razorpay.ts";
import { readNetwork } from "./request.ts";
import { publishResults } from "./results.ts";
import { readSession } from "./session.ts";
import { tournamentRoutes } from "./tournament-routes.ts";

const routes: Routes = {
  ...authRoutes, ...memberRoutes, ...contentRoutes, ...tournamentRoutes, ...paymentRoutes,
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
  if (request.method !== "GET" && !isFromThisSite(context)) return refuse(403, "Request not allowed.");
  const route = `${request.method} ${url.pathname}`;
  if (!Object.hasOwn(routes, route)) return refuse(404, "Not found.");
  return routes[route](context);
}

function allowRazorpay(policy: string) {
  return Object.entries(RAZORPAY_SOURCES).reduce((text, [rule, source]) => {
    return text.replace(rule, `${rule} ${source}`);
  }, policy);
}

async function servePrivatePage({ request, env, sql }: Context) {
  const user = await readSession(sql, request);
  if (!user) return Response.redirect(new URL("/login", request.url).toString(), 302);

  const page = await env.ASSETS.fetch(request);
  const headers = new Headers(page.headers);
  headers.set("Cache-Control", "private, no-store");
  const policy = headers.get("Content-Security-Policy");
  if (policy && hasPayments(env)) headers.set("Content-Security-Policy", allowRazorpay(policy));
  return new Response(page.body, { status: page.status, headers });
}

const worker = {
  /** Every night. Repairs what could not be published or confirmed during the day, and adds people who turned 18. */
  async scheduled(_event: unknown, env: Env) {
    const sql = neon(env.DATABASE_URL);
    const publishers = [publishContent, publishMembers, publishResults];
    await tryPublish(env, ...publishers.map((publishFile) => publishFile(sql, env.FILES)));
    if (hasPayments(env)) await checkOpenPayments(sql, env);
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
      if (isApi) return refuse(500, FAILED);
      return new Response(FAILED, { status: 500, headers: { "Cache-Control": "no-store" } });
    }
  },
};

export default worker;
