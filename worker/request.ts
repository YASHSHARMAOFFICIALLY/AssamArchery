import { MIN_PASSWORD_LENGTH, publicRoles } from "../src/lib/roles.ts";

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
const MAX_BODY_BYTES = 8000;
const MAX_LOGIN_LENGTH = 254;
const MAX_PASSWORD_LENGTH = 200;

const MAX_NAME_LENGTH = 100;
const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ID_FORMAT = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** Returns an empty object for anything that is not a small JSON object. */
export async function readFields(request: Request, maxBytes = MAX_BODY_BYTES): Promise<Record<string, unknown>> {
  const text = await readLimitedText(request, maxBytes);
  try {
    return Object(JSON.parse(text ?? "{}"));
  } catch {
    return {};
  }
}

/** Trims a one-line text field. Returns null if it is missing, too long or has hidden characters. */
export function cleanLine(value: unknown, maxLength: number) {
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

/** Returns null when the password cannot be used as a new one. */
export function readNewPassword(value: unknown) {
  return isPassword(value) && value.length >= MIN_PASSWORD_LENGTH ? value : null;
}

export const PASSWORD_RULE = `Use a password of ${MIN_PASSWORD_LENGTH} to ${MAX_PASSWORD_LENGTH} characters.`;

export function readEmail(value: unknown) {
  const email = cleanLine(value, MAX_LOGIN_LENGTH)?.toLowerCase();
  return email && EMAIL_FORMAT.test(email) ? email : null;
}

export const readName = (value: unknown) => cleanLine(value, MAX_NAME_LENGTH);

/** Returns the name, email and password of a new account, or a message to correct them. */
export function readAccount(fields: Record<string, unknown>) {
  const fullName = readName(fields.fullName);
  if (!fullName) return "Enter your full name.";
  const email = readEmail(fields.email);
  if (!email) return "Enter a valid email address.";
  const password = readNewPassword(fields.password);
  if (!password) return PASSWORD_RULE;
  return { fullName, email, password };
}

export const readRole = (value: unknown) => publicRoles.find((name) => name === value) ?? null;
export const isId = (value: unknown): value is string => typeof value === "string" && ID_FORMAT.test(value);

const MAX_FORM_BYTES = 20_000_000;

/** Reads a form with files. The other fields are JSON in "data". Returns null if it is unusable. */
export async function readForm(request: Request) {
  const size = Number(request.headers.get("content-length"));
  if (!size || size > MAX_FORM_BYTES) return null;
  try {
    const form = await request.formData();
    const data: Record<string, unknown> = Object(JSON.parse(String(form.get("data"))));
    return { form, data };
  } catch {
    return null;
  }
}
