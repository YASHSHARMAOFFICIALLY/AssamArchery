import { site } from "../src/data/site.ts";
import { publicRoles, roleLabels, roleSlug } from "../src/lib/roles.ts";
import type { Role } from "../src/lib/roles.ts";
import type { Env } from "./http.ts";
import type { Decision } from "./members.ts";
import { collectProblems, reportProblem } from "./problems.ts";
import type { Background } from "./problems.ts";
import { hasPayments } from "./razorpay.ts";
import type { Sql } from "./session.ts";

type Address = { email: string; name: string };
type Message = { to: string; from: Address; replyTo: string; subject: string; text: string };
/** The part of Cloudflare's email service this site uses. */
export type EmailService = { send(message: Message): Promise<unknown> };

type Letter = {
  to: string;
  /** Only for someone the office has looked at. Everyone else may have typed any text as their name. */
  name?: string;
  subject: string;
  lines: string[];
  /** Whose email this is, for the Health tab, if "label" does not say it. Never the address. */
  about?: string;
};

/** The same address is allowed in wrangler.jsonc. */
const SENDER = { email: "noreply@assamarchery.com", name: site.name };

// Plain text only: it needs no design, and a name can never become a part of the page.
function writeLetter({ to, name, subject, lines }: Letter): Message {
  const text = [name ? `Dear ${name},` : "Hello,", ...lines, site.name].join("\n\n");
  return { to, from: SENDER, replyTo: site.email, subject, text };
}

/**
 * Sends after the answer, so nobody waits for it and the time of an answer says nothing about an account. A failure
 * goes to the Health tab. The address stays out of it: only the registration and the code of the email service are kept.
 */
export function sendLater(env: Env, background: Background, label: string, prepare: () => Promise<Letter | null>) {
  const work = async () => {
    let who = "";
    try {
      const letter = await prepare();
      if (letter?.about) who = ` for ${letter.about}`;
      if (letter) await env.EMAIL.send(writeLetter(letter));
    } catch (error) {
      const { code, name } = error as { code?: string; name?: string };
      reportProblem("email-failed", `${label}${who}:`, code ?? name ?? "unknown reason");
    }
  };
  background.waitUntil(collectProblems(env, background, work));
}

type Decided = {
  fullName: string;
  role: Role;
  memberId: string | null;
  reason: string | null;
  /** Whether a yearly fee goes back. */
  isFeeReturned?: boolean;
  /** The status of each other role this person has. */
  otherStatuses: string[];
  /** Whether there is a yearly fee, which lets people log in before the approval. */
  hasFee: boolean;
};

/**
 * A login needs one active role or, with a yearly fee, one that waits: see logIn in auth-routes.ts. registerAccount in
 * members.ts takes a new form only if every role was sent back.
 */
function explainCorrection(role: Role, otherStatuses: string[], hasFee: boolean) {
  if (otherStatuses.includes("active") || (hasFee && otherStatuses.includes("pending"))) {
    return `Please log in and correct it in your account: ${site.url}/login`;
  }
  if (otherStatuses.includes("suspended")) {
    return `Another registration of yours is suspended, so you cannot correct this one yourself. Write to ${site.email}.`;
  }
  if (otherStatuses.includes("pending")) {
    return "Another registration of yours is still being checked. You can correct this one after that. "
      + "You will get an email about the other one.";
  }
  const link = `Please correct it and register again with the same email and password: ${site.url}/register/${roleSlug(role)}`;
  if (!otherStatuses.includes("rejected")) return link;
  if (hasFee) {
    return `${link}\n\nAnother registration of yours was sent back too. Send only one of the two forms this way. `
      + "Then log in and correct the other one in your account.";
  }
  // The first form makes that role wait again, and then registerAccount takes no second one.
  return `${link}\n\nAnother registration of yours was sent back too. Send only one of the two forms now. `
    + "Once it is approved, log in and correct the other one in your account. A second form sent before that is not saved.";
}

export function describeDecision(decision: Decision, decided: Decided) {
  const { fullName, role, memberId, reason, isFeeReturned, otherStatuses, hasFee } = decided;
  const label = roleLabels[role];
  const why = reason ? [`Reason: ${reason}`] : [];
  const letters: Record<Decision, Omit<Letter, "to" | "about">> = {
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
        explainCorrection(role, otherStatuses, hasFee),
      ],
    },
    refused: {
      name: fullName,
      subject: "Your registration was not accepted",
      lines: [
        `The association did not accept your registration as ${label}.`,
        ...why,
        ...(isFeeReturned ? ["Your yearly fee is returned in full. It usually takes 5 to 7 working days to arrive."] : []),
        `If you have a question, write to ${site.email}.`,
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
  sendLater(env, background, `decision on registration ${id}`, async () => {
    const [member] = await sql`
      select users.email, users.full_name as "fullName", user_roles.role, user_roles.member_id as "memberId",
        user_roles.reject_reason as reason,
        exists (
          select 1 from payments
          where user_role_id = user_roles.id and refund_due and status in ('paid', 'refunded')
        ) as "isFeeReturned",
        array(
          select other.status from user_roles other
          where other.user_id = user_roles.user_id and other.id <> user_roles.id
        ) as "otherStatuses"
      from user_roles join users on users.id = user_roles.user_id
      where user_roles.id = ${id} and user_roles.role = any(${[...publicRoles]}::text[])
        and user_roles.status = ${decision}
    `;
    if (!member) return null;
    return { to: member.email, ...describeDecision(decision, { ...member, hasFee: hasPayments(env) } as Decided) };
  });
}
