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

/** Returns null when the request is not a usable login. */
export async function readCredentials(request: Request) {
  const text = await readLimitedText(request, MAX_BODY_BYTES);
  if (!text) return null;
  try {
    const { login, password } = JSON.parse(text);
    if (typeof login !== "string" || typeof password !== "string") return null;
    const cleanLogin = login.trim().toLowerCase();
    if (!cleanLogin || cleanLogin.length > MAX_LOGIN_LENGTH || CONTROL_CHARACTERS.test(cleanLogin)) return null;
    if (!password || password.length > MAX_PASSWORD_LENGTH) return null;
    return { login: cleanLogin, password };
  } catch {
    return null;
  }
}
