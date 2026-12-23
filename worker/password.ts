import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

// OWASP's scrypt setting for servers with little memory: 16 MB, five passes.
const COST = { N: 16384, r: 8, p: 5 };
const KEY_LENGTH = 32;

function deriveKey(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password.normalize("NFKC"), salt, KEY_LENGTH, COST, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await deriveKey(password, salt);
  return `scrypt:${salt.toString("hex")}:${key.toString("hex")}`;
}

// Used when the account does not exist, so both cases take equally long.
const UNKNOWN_ACCOUNT_HASH = `scrypt:${"0".repeat(32)}:${"0".repeat(KEY_LENGTH * 2)}`;

export async function verifyPassword(password: string, storedHash: string | undefined) {
  const [, salt, key] = (storedHash ?? UNKNOWN_ACCOUNT_HASH).split(":");
  const expected = Buffer.from(key, "hex");
  const actual = await deriveKey(password, Buffer.from(salt, "hex"));
  return timingSafeEqual(actual, expected) && storedHash !== undefined;
}
