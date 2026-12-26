import { site } from "../src/data/site.ts";
import { publicRoles, roleLabels, roleSlug } from "../src/lib/roles.ts";
import type { Role } from "../src/lib/roles.ts";
import type { Env } from "./http.ts";
import type { Decision } from "./members.ts";
import { collectProblems, reportProblem } from "./problems.ts";
import type { Background } from "./problems.ts";
import type { Sql } from "./session.ts";

type Address = { email: string; name: string };
type Message = { to: string; from: Address; replyTo: string; subject: string; text: string };
/** The part of Cloudflare's email service this site uses. */
export type EmailService = { send(message: Message): Promise<unknown> };

type Letter = { to: string; name: string; subject: string; lines: string[] };

/** The same address is allowed in wrangler.jsonc. */
const SENDER = { email: "noreply@assamarchery.com", name: site.name };

// Plain text only: it needs no design, and a name can never become a part of the page.
function writeLetter({ to, name, subject, lines }: Letter): Message {
  const text = [`Dear ${name},`, ...lines, site.name].join("\n\n");
  return { to, from: SENDER, replyTo: site.email, subject, text };
}

/**
 * Sends after the answer, so nobody waits for it and the time of an answer says nothing about an account. A failure
 * goes to the Health tab. The address stays out of it: only the code of the email service is kept.
 */
export function sendLater(env: Env, background: Background, subject: string, prepare: () => Promise<Letter | null>) {
  const work = async () => {
    try {
      const letter = await prepare();
      if (letter) await env.EMAIL.send(writeLetter(letter));
    } catch (error) {
      const { code, name } = error as { code?: string; name?: string };
      reportProblem("email-failed", `${subject}:`, code ?? name ?? "unknown reason");
    }
  };
  background.waitUntil(collectProblems(env, background, work));
}

type Decided = { fullName: string; role: Role; memberId: string | null; reason: string | null };

export function describeDecision(decision: Decision, { fullName, role, memberId, reason }: Decided) {
  const label = roleLabels[role];
  const why = reason ? [`Reason: ${reason}`] : [];
  const letters: Record<Decision, Omit<Letter, "to">> = {
    active: {
      name: fullName,
      subject: "Your registration is approved",
      lines: [
        `Your registration as ${label} is approved. Your member ID is ${memberId}.`,
        `Log in to see your ID card: ${site.url}/login`,
      ],
    },
    rejected: {
      name: fullName,
      subject: "Your registration needs a correction",
      lines: [
        `Your registration as ${label} could not be approved yet.`,
        ...why,
        `Please correct it and register again with the same email and password: ${site.url}/register/${roleSlug(role)}`,
      ],
    },
    suspended: {
      name: fullName,
      subject: "Your membership is suspended",
      lines: [
        `Your membership as ${label} is suspended.`,
        ...why,
        `If you have a question, write to ${site.email}.`,
      ],
    },
  };
  return letters[decision];
}

/** Tells a member what the office decided. District logins get no email. */
export function sendDecision(sql: Sql, env: Env, background: Background, id: string, decision: Decision) {
  sendLater(env, background, "decision", async () => {
    const [member] = await sql`
      select users.email, users.full_name as "fullName", user_roles.role, user_roles.member_id as "memberId",
        user_roles.reject_reason as reason
      from user_roles join users on users.id = user_roles.user_id
      where user_roles.id = ${id} and user_roles.role = any(${[...publicRoles]}::text[])
        and user_roles.status = ${decision}
    `;
    if (!member) return null;
    return { to: member.email, ...describeDecision(decision, member as Decided) };
  });
}
