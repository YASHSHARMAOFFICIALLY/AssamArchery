import { MIN_PASSWORD_LENGTH, publicRoles } from "../src/lib/roles.ts";
import type { Role } from "../src/lib/roles.ts";

/** Reads the body, but stops as soon as it is larger than allowed. Returns null if so. */
export async function readLimitedText(request: Request, maxBytes: number) {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}

/**
 * The visitor's network, used as a rate limit key. One IPv6 customer owns a whole /64
 * block, so only the first four groups count.
 */
export function readNetwork(request: Request) {
  const ip = request.headers.get("cf-connecting-ip") ?? "local";
  if (!ip.includes(":") || ip.includes(".")) return ip;

  const [start, end = ""] = ip.split("::");
  const startGroups = start.split(":").filter(Boolean);
  const endGroups = end.split(":").filter(Boolean);
  const missing = ip.includes("::") ? 8 - startGroups.length - endGroups.length : 0;
  const groups = [...startGroups, ...Array<string>(missing).fill("0"), ...endGroups];
  return groups.slice(0, 4).join(":");
}

const CONTROL_CHARACTERS = /\p{Cc}/u;
const MAX_BODY_BYTES = 2000;
const MAX_LOGIN_LENGTH = 254;
const MAX_PASSWORD_LENGTH = 200;

const MAX_NAME_LENGTH = 100;
const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ID_FORMAT = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

export type Registration = {
  fullName: string;
  email: string;
  password: string;
  role: Role;
};

/** Returns an empty object for anything that is not a small JSON object. */
async function readFields(request: Request): Promise<Record<string, unknown>> {
  const text = await readLimitedText(request, MAX_BODY_BYTES);
  try {
    return Object(JSON.parse(text ?? "{}"));
  } catch {
    return {};
  }
}

/** Trims a one-line text field. Returns null if it is missing, too long or has hidden characters. */
function cleanLine(value: unknown, maxLength: number) {
  if (typeof value !== "string") return null;
  const line = value.trim();
  if (!line || line.length > maxLength || CONTROL_CHARACTERS.test(line)) return null;
  return line;
}

function isPassword(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= MAX_PASSWORD_LENGTH;
}

/** Returns null when the request is not a usable login. */
export async function readCredentials(request: Request) {
  const { login, password } = await readFields(request);
  const cleanLogin = cleanLine(login, MAX_LOGIN_LENGTH)?.toLowerCase();
  if (!cleanLogin || !isPassword(password)) return null;
  return { login: cleanLogin, password };
}

/** Returns the registration, or a message that says what to correct. */
export async function readRegistration(request: Request): Promise<Registration | string> {
  const fields = await readFields(request);
  const role = publicRoles.find((name) => name === fields.role);
  if (!role) return "Choose a role.";
  const fullName = cleanLine(fields.fullName, MAX_NAME_LENGTH);
  if (!fullName) return "Enter your full name.";
  const email = cleanLine(fields.email, MAX_LOGIN_LENGTH)?.toLowerCase();
  if (!email || !EMAIL_FORMAT.test(email)) return "Enter a valid email address.";
  const { password } = fields;
  if (!isPassword(password) || password.length < MIN_PASSWORD_LENGTH) {
    return `Use a password of ${MIN_PASSWORD_LENGTH} to ${MAX_PASSWORD_LENGTH} characters.`;
  }
  return { fullName, email, password, role };
}

/** Returns null when the request is not a usable approval decision. */
export async function readDecision(request: Request) {
  const { id, decision } = await readFields(request);
  if (typeof id !== "string" || !ID_FORMAT.test(id)) return null;
  if (decision !== "active" && decision !== "rejected") return null;
  return { id, decision } as const;
}
