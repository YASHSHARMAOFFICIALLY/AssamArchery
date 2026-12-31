import type { EmailService } from "./email.ts";
import type { Bucket } from "./files.ts";
import { hideAddress, reportProblem } from "./problems.ts";
import type { Background } from "./problems.ts";
import { hasPayments } from "./razorpay.ts";
import { readSession } from "./session.ts";
import type { SessionUser, Sql } from "./session.ts";

type RateLimiter = {
  limit(options: { key: string }): Promise<{ success: boolean }>;
};

export type Env = {
  DATABASE_URL: string;
  ASSETS: { fetch(request: Request): Promise<Response> };
  FILES: Bucket;
  EMAIL: EmailService;
  REQUEST_LIMIT: RateLimiter;
  LOGIN_LIMIT_BY_NETWORK: RateLimiter;
  LOGIN_LIMIT_BY_ACCOUNT: RateLimiter;
  /** Secrets for the yearly fee. See hasPayments in razorpay.ts. */
  RAZORPAY_KEY_ID?: string;
  RAZORPAY_KEY_SECRET?: string;
  RAZORPAY_WEBHOOK_SECRET?: string;
  /** "off" stops new fees. The keys stay, because refunds still need them. */
  YEARLY_FEE?: string;
  /** Only for the checks, which use a stand-in for Razorpay. */
  RAZORPAY_URL?: string;
};

export type Context = { request: Request; url: URL; env: Env; sql: Sql; background: Background };
export type Handler = (context: Context) => Promise<Response>;
export type Routes = Record<string, Handler>;

export const TOO_MANY = "Too many attempts. Please wait a minute and try again.";
export const LOCKED = "Too many attempts. Please wait 15 minutes and try again.";
export const FAILED = "Something went wrong. Please try again.";
export const NOT_PUBLISHED = "Saved, but the website could not be updated yet. Do not send it again: "
  + "it is updated tonight, or when an admin presses Publish everything again in the Health tab.";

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

/** After a save. The warning says that the website still shows the old data. */
export const replySaved = (warning?: string) => reply(200, { ok: true, warning });

export const describeError = (error: unknown, env: Env) => hideAddress(String(error), env.DATABASE_URL);

/**
 * Waits for the public files. Everything is already saved then, so a failure is only a warning: an
 * error would make people send the same thing twice.
 */
export async function tryPublish(env: Env, ...jobs: Promise<void>[]) {
  const failed = (await Promise.allSettled(jobs)).filter((result) => result.status === "rejected");
  for (const { reason } of failed) reportProblem("publish-failed", describeError(reason, env));
  return failed.length > 0 ? NOT_PUBLISHED : undefined;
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
    const user = await readSession(context.sql, context.request, hasPayments(context.env));
    if (!user) return refuse(401, "Please log in.");
    if (!isAllowed(user)) return refuse(403, "You do not have permission to do this.");
    return handler(context, user);
  };
}

export const anyone = () => true;
export const isAdmin = (user: SessionUser) => user.roles.includes("admin");
