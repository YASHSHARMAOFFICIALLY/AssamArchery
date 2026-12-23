import type { Bucket } from "./files.ts";
import { readSession } from "./session.ts";
import type { SessionUser, Sql } from "./session.ts";

type RateLimiter = {
  limit(options: { key: string }): Promise<{ success: boolean }>;
};

export type Env = {
  DATABASE_URL: string;
  ASSETS: { fetch(request: Request): Promise<Response> };
  FILES: Bucket;
  REQUEST_LIMIT: RateLimiter;
  LOGIN_LIMIT_BY_NETWORK: RateLimiter;
  LOGIN_LIMIT_BY_ACCOUNT: RateLimiter;
};

export type Context = { request: Request; url: URL; env: Env; sql: Sql };
export type Handler = (context: Context) => Promise<Response>;
export type Routes = Record<string, Handler>;

export const TOO_MANY = "Too many attempts. Please wait a minute and try again.";
export const LOCKED = "Too many attempts. Please wait 15 minutes and try again.";
export const FAILED = "Something went wrong. Please try again.";
export const NOT_PUBLISHED = "Saved, but the website could not be updated yet. Do not send it again: "
  + "the website is updated with the next change, or tonight.";

export function reply(status: number, body: object, headers: Record<string, string> = {}) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...headers,
    },
  });
}

export const refuse = (status: number, message: string) => reply(status, { message });

export async function isOverLimit(limiter: RateLimiter, key: string) {
  const { success } = await limiter.limit({ key });
  return !success;
}

type UserHandler = (context: Context, user: SessionUser) => Promise<Response>;

/** Runs the handler only for signed-in people who pass the check. */
export function forUsers(isAllowed: (user: SessionUser) => boolean, handler: UserHandler): Handler {
  return async (context) => {
    const user = await readSession(context.sql, context.request);
    if (!user) return refuse(401, "Please log in.");
    if (!isAllowed(user)) return refuse(403, "You do not have permission to do this.");
    return handler(context, user);
  };
}

export const anyone = () => true;
export const isAdmin = (user: SessionUser) => user.roles.includes("admin");
