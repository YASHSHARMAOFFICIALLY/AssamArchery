// Shared by the checks with accounts. Only for the local test server and database.
import { neon } from "@neondatabase/serverless";
import { readFileSync } from "node:fs";

if (process.env.TEST_DATABASE !== "1") throw new Error("Run this only against the test database.");

export const BASE = process.env.CHECK_URL ?? "http://localhost:8799";
export const sql = neon(process.env.DATABASE_URL);

const lines = readFileSync(".accounts.dev", "utf8").trim().split("\n").map((line) => JSON.parse(line));
// A password reset adds a newer line for the same login, and the newest one counts.
const accountsByLogin = new Map();
for (const line of lines) accountsByLogin.set(line.login, { ...accountsByLogin.get(line.login), ...line });
export const accounts = [...accountsByLogin.values()].filter((account) => account.roles);
export const findAccount = (key) => accounts.find((account) => account.login === `${key}@example.test`);

let passed = 0;
let failed = 0;

export function check(name, isOk, detail = "") {
  if (isOk) passed++;
  else failed++;
  console.log(isOk ? "PASS" : "FAIL", name, isOk ? "" : detail);
}

export function finish() {
  console.log(`${passed} passed, ${failed} failed`);
  process.exitCode = failed > 0 ? 1 : 0;
}

export function post(path, body, headers = {}) {
  return fetch(BASE + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: BASE, ...headers },
    body: JSON.stringify(body ?? {}),
  });
}

export const readCookie = (response) => response.headers.get("set-cookie")?.split(";")[0] ?? "";

export async function logIn(login, password) {
  const response = await post("/api/login", { login, password });
  return { status: response.status, message: (await response.json()).message, cookie: readCookie(response) };
}
