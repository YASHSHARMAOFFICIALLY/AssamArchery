import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { readContentForm } from "../src/lib/content.ts";
import { canPay, findNextEnd, isPaid, readDay, mustPayFirst } from "../src/lib/fees.ts";
import { toCsv } from "../src/lib/csv.ts";
import { groupByEvent, readResults } from "../src/lib/results.ts";
import { districts, isMinor, isShown, listFields } from "../src/lib/registration.ts";
import { publicRoles, roleLabels } from "../src/lib/roles.ts";
import { hashPassword, verifyPassword } from "./password.ts";
import { checkAnswers } from "./answers.ts";
import { contentRoutes } from "./content-routes.ts";
import { detectType, saveWithFiles } from "./files.ts";
import type { Bucket } from "./files.ts";
import { describeDecision, sendLater } from "./email.ts";
import type { Env } from "./http.ts";
import { healthRoutes } from "./health-routes.ts";
import { mergeKnown, pickReused } from "./known.ts";
import { receiveMessage } from "./payment-routes.ts";
import { isSignedByRazorpay } from "./razorpay.ts";
import { readAccount, readCredentials, readNetwork, readRole } from "./request.ts";
import worker from "./index.ts";
import { memberRoutes } from "./member-routes.ts";
import { registerAccount } from "./members.ts";
import { passwordResetRoutes } from "./password-reset.ts";
import { saveProblems } from "./problems.ts";
import { readDistrictLimit } from "./session.ts";
import type { Sql } from "./session.ts";
import { tournamentRoutes } from "./tournament-routes.ts";

const loginRequest = (body: string) => new Request("https://site.test", { method: "POST", body });
const requestFrom = (ip: string) => new Request("https://site.test", { headers: { "cf-connecting-ip": ip } });

test("only the right password is accepted", async () => {
  const hash = await hashPassword("right");
  assert.equal(await verifyPassword("right", hash), true);
  assert.equal(await verifyPassword("wrong", hash), false);
  assert.equal(await verifyPassword("right", undefined), false);
  assert.notEqual(hash, await hashPassword("right"));
});

test("login is cleaned and bad input is refused", async () => {
  const good = await readCredentials(loginRequest('{"login":" A@B.com ","password":" p "}'));
  assert.deepEqual(good, { login: "a@b.com", password: " p " });

  const tooLarge = JSON.stringify({ login: "a", password: "b", extra: "x".repeat(9000) });
  const badBodies = ["", "null", "[]", "{", '{"login":1,"password":"b"}', '{"login":"a\\u0000","password":"b"}', tooLarge];
  for (const body of badBodies) assert.equal(await readCredentials(loginRequest(body)), null, body.slice(0, 40));
});

test("a new account needs a name, a real email and a long enough password", () => {
  const good = { fullName: " Rima Das ", email: "Rima@Example.com", password: "long enough" };
  assert.deepEqual(readAccount(good), { fullName: "Rima Das", email: "rima@example.com", password: "long enough" });
  const mistakes = [{ fullName: " " }, { fullName: "a\nb" }, { email: "rima" }, { password: "short" }, { password: "x".repeat(201) }];
  for (const mistake of mistakes) assert.equal(typeof readAccount({ ...good, ...mistake }), "string", JSON.stringify(mistake));
});

test("only public roles can be registered", () => {
  assert.equal(readRole("coach"), "coach");
  for (const role of ["admin", "district_association", "", undefined, "toString"]) assert.equal(readRole(role), null);
});

/** Fills in every field of a form with a valid answer. */
function fillIn(role: (typeof publicRoles)[number]) {
  const samples = { phone: "9876543210", email: "a@b.com", date: "2000-01-31", year: "2015", pin: "781007", digits4: "12AB" };
  const answers: Record<string, unknown> = {};
  for (const field of listFields(role)) {
    if (field.kind === "checks") answers[field.name] = [field.options?.[0]];
    else if (field.kind === "select") answers[field.name] = field.options?.[0];
    else answers[field.name] = samples[field.kind as keyof typeof samples] ?? "Some text";
  }
  return answers;
}

test("every role's form accepts complete answers and names what is missing", () => {
  for (const role of publicRoles) {
    const complete = fillIn(role);
    assert.equal(typeof checkAnswers(listFields(role), complete), "object", `${role}: ${checkAnswers(listFields(role), complete)}`);
    for (const field of listFields(role)) {
      const isNeeded = !field.isOptional && field.kind !== "image" && field.kind !== "document" && isShown(field, complete);
      if (!isNeeded) continue;
      const result = checkAnswers(listFields(role), { ...complete, [field.name]: "" });
      assert.ok(typeof result === "string" && result.includes(field.label), `${role}.${field.name}`);
    }
  }
});

test("wrong answers are refused and unknown ones dropped", () => {
  const good = fillIn("archer");
  const mistakes = [
    { phone: "12345" }, { dob: "2000-02-31" }, { dob: "2999-01-01" }, { pin: "000000" },
    { district: "Mumbai" }, { coachSince: "1800" }, { motherName: "x".repeat(151) }, { fatherName: { a: 1 } },
  ];
  for (const mistake of mistakes) assert.equal(typeof checkAnswers(listFields("archer"), { ...good, ...mistake }), "string", JSON.stringify(mistake));
  const clean = checkAnswers(listFields("archer"), { ...good, isAdmin: true });
  assert.ok(typeof clean === "object" && !("isAdmin" in clean));
});

test("an archer must say whether they have the sports IDs, and give the ones they have", () => {
  const archer = fillIn("archer");
  const answer = (change: object) => checkAnswers(listFields("archer"), { ...archer, ...change });
  for (const [question, number] of [["hasNsrsId", "nsrsId"], ["hasAaiId", "aaiId"]]) {
    assert.equal(typeof answer({ [question]: "" }), "string", question);
    assert.equal(typeof answer({ [question]: "Yes", [number]: " " }), "string", number);
    const beginner = answer({ [question]: "No" });
    assert.ok(typeof beginner === "object" && !(number in beginner), number);
  }
});

test("people under 18 must name a guardian", () => {
  const today = new Date("2026-12-23");
  assert.equal(isMinor("2008-12-24", today), true);
  assert.equal(isMinor("2008-12-23", today), false);
  const afterMidnightInIndia = new Date("2026-12-23T19:00:00Z");
  assert.equal(isMinor("2008-12-24", afterMidnightInIndia), false);
  for (const role of publicRoles) {
    const child = { ...fillIn(role), dob: `${new Date().getFullYear() - 10}-01-01` };
    assert.equal(typeof checkAnswers(listFields(role), child), "object", role);
    assert.equal(typeof checkAnswers(listFields(role), { ...child, guardianName: "" }), "string", role);
  }
});

test("a file's real type is read from its bytes", () => {
  const bytes = (text: string) => Uint8Array.from(text, (letter) => letter.charCodeAt(0)).buffer;
  assert.equal(detectType(bytes("\xFF\xD8\xFF\xE0 photo")), "image/jpeg");
  assert.equal(detectType(bytes("\x89PNG\r\n\x1A\n....")), "image/png");
  assert.equal(detectType(bytes("RIFF1234WEBPVP8 ")), "image/webp");
  assert.equal(detectType(bytes("%PDF-1.7 ...")), "application/pdf");
  for (const bad of ["<html><script>", "<svg onload=", "GIF89a......", ""]) assert.equal(detectType(bytes(bad)), null, bad);
});

test("one IPv6 customer counts as one network", () => {
  assert.equal(readNetwork(requestFrom("203.0.113.9")), "203.0.113.9");
  assert.equal(readNetwork(requestFrom("2001:db8:1:2:aaaa::1")), "2001:db8:1:2");
  assert.equal(readNetwork(requestFrom("2001:db8:1:2:3:4:5:6")), "2001:db8:1:2");
  assert.equal(readNetwork(requestFrom("2001:db8::1")), "2001:db8:0:0");
});

test("the database allows exactly the roles in the code", () => {
  const schema = readFileSync(new URL("../db/011-executive-member.sql", import.meta.url), "utf8");
  const [, list] = schema.match(/check \(role in \(([^)]+)\)/) ?? [];
  const roles = [...list.matchAll(/'(\w+)'/g)].map((match) => match[1]);
  assert.deepEqual(roles.toSorted(), Object.keys(roleLabels).toSorted());
});

test("the database has exactly the districts in the form", () => {
  const sql = readFileSync(new URL("../db/002-members.sql", import.meta.url), "utf8");
  const names = [...sql.matchAll(/\('([^']+)'\)/g)].map((match) => match[1]);
  assert.deepEqual(names, [...districts]);
});

test("published links cannot run code or leave through a trick", () => {
  const { fields } = readContentForm("slide");
  const isAccepted = (link: string) => typeof checkAnswers(fields, { headline: "Hello", link }) === "object";
  for (const good of ["/events", "https://example.com/a?b=c", ""]) assert.ok(isAccepted(good), good);
  const tricks = ["javascript:alert(1)", "//evil.com", "/\\evil.com", "http://example.com", "data:text/html,x", "https://a b"];
  for (const bad of tricks) assert.ok(!isAccepted(bad), bad);
});

test("events may be in the future but birthdays may not", () => {
  const event = { title: "Camp", level: "State", startDate: "2099-01-01", location: "Guwahati" };
  assert.equal(typeof checkAnswers(readContentForm("event").fields, event), "object");
});

test("downloaded tables cannot run formulas", () => {
  assert.equal(toCsv([["=1+1", 'Say "hi"', "Rima, Das"]]), `"'=1+1","Say ""hi""","Rima, Das"`);
});

test("Excel keeps every digit of a long number or one that starts with zero", () => {
  assert.equal(toCsv([["123456789012", "007", "9876543210", "0"]]), `"=""123456789012""","=""007""","9876543210","0"`);
});

test("results must be whole numbers in range, once per entry", () => {
  const good = { entryId: "a", place: 1, score: 0, seenPlace: null, seenScore: null };
  assert.deepEqual(readResults([good]), [good]);
  const emptied = { ...good, place: null, score: null, seenPlace: 1, seenScore: 0 };
  assert.deepEqual(readResults([emptied]), [emptied]);
  const bad = [{ place: 0 }, { place: 1.5 }, { place: "1" }, { score: -1 }, { score: 10000 }, { score: undefined }, { seenPlace: undefined }];
  for (const part of bad) assert.equal(readResults([{ ...good, ...part }]), null, JSON.stringify(part));
  for (const list of [null, [], [null], [good, good]]) assert.equal(readResults(list), null);
});

test("archers are grouped by category and gender", () => {
  const man = { category: "Recurve", gender: "Male" };
  const woman = { category: "Recurve", gender: "Female" };
  assert.deepEqual(groupByEvent([woman, man, man]), [["Recurve Men", [man, man]], ["Recurve Women", [woman]]]);
});

/** Calls a route as an admin. "rows" is the answer of the database to every question but the login. */
function callAsAdmin(route: string, body: object, rows: object[], deleted: string[] = []) {
  const admin = { id: "a", full_name: "Admin", roles: ["admin"], district_id: null };
  const sql = async (parts: TemplateStringsArray) => (parts.join().includes("from sessions") ? [admin] : rows);
  const brokenStorage = {
    get: () => Promise.reject(new Error("storage is down")),
    delete: async (keys: string[]) => void deleted.push(...keys),
  };
  const env = { DATABASE_URL: "x", FILES: brokenStorage } as unknown as Env;
  const url = new URL("https://site.test/api");
  const headers = { cookie: `__Host-session=${"x".repeat(43)}` };
  const request = new Request(url, { method: "POST", headers, body: JSON.stringify(body) });
  const routes = { ...tournamentRoutes, ...contentRoutes };
  return routes[route]({ request, url, env, sql: sql as unknown as Sql, background: { waitUntil: () => {} } });
}

test("a saved change is a success with a warning when the website cannot be updated", async (t) => {
  t.mock.method(console, "error", () => {});
  const id = "00000000-0000-4000-8000-000000000000";
  const saved = await callAsAdmin("POST /api/results/public", { tournamentId: id, isPublic: true }, [{ name: "Cup" }]);
  assert.equal(saved.status, 200);
  assert.match((await saved.json()).warning, /^Saved, but/);
  const refused = await callAsAdmin("POST /api/tournaments/delete", { id }, []);
  assert.equal(refused.status, 409);
});

test("a file stays while the website could not be updated and still shows it", async (t) => {
  t.mock.method(console, "error", () => {});
  const id = "00000000-0000-4000-8000-000000000000";
  const item = { kind: "news", answers: { title: "Camp" }, files: { image: { key: "public/a.png", type: "image/png" } } };
  const deleted: string[] = [];
  const response = await callAsAdmin("POST /api/content/delete", { id }, [item], deleted);
  assert.match((await response.json()).warning, /^Saved, but/);
  assert.deepEqual(deleted, []);
});

test("a problem waits in the storage while the database is down", async () => {
  const kept: Record<string, string> = {};
  const bucket = { put: async (key: string, value: string) => void (kept[key] = value) } as unknown as Bucket;
  const sql = (() => Promise.reject(new Error("down"))) as unknown as Sql;
  const problem = { kind: "request-failed", detail: "GET /api/me" } as const;
  await saveProblems(sql, bucket, [problem, problem]);
  assert.equal(Object.keys(kept).length, 1);
  assert.match(Object.values(kept)[0], /GET \/api\/me/);
});

test("the night closes a publishing problem that waited while the database was down", async (t) => {
  t.mock.method(console, "error", () => {});
  const waiting = { kind: "publish-failed", detail: "public/members.json", time: "2026-12-26T00:00:00Z" };
  const steps: string[] = [];
  t.mock.method(globalThis, "fetch", async (_url: string, { body }: { body: string }) => {
    if (body.includes("insert into problems") && body.includes("publish-failed")) steps.push("brought in");
    if (body.includes("update problems") && body.includes("publish-failed")) steps.push("closed");
    return Response.json({ fields: [], rows: [], command: "", rowCount: 0 });
  });
  const bucket = {
    list: async () => ({ objects: [{ key: "problems/a.json", size: 1 }], truncated: false }),
    get: async () => ({ body: new Response(JSON.stringify(waiting)).body }),
    put: async () => ({ etag: "a" }),
    delete: async () => {},
  };
  const env = { DATABASE_URL: "postgresql://user:secret@db.test/x", FILES: bucket } as unknown as Env;
  const later: Promise<unknown>[] = [];
  await worker.scheduled(null, env, { waitUntil: (work) => void later.push(work) });
  await Promise.all(later);
  assert.deepEqual(steps, ["brought in", "closed"]);
});

test("a stranger cannot use up the password links of someone else", async (t) => {
  t.mock.method(console, "error", () => {});
  const counts = new Map<string, number>();
  const sql = Object.assign((_parts: TemplateStringsArray, ...values: unknown[]) => values, {
    transaction: async ([, [key]]: string[][]) => {
      counts.set(key, (counts.get(key) ?? 0) + 1);
      return [[], [{ count: counts.get(key) }]];
    },
  });
  const limiter = { limit: async () => ({ success: true }) };
  async function ask(ip: string) {
    const url = new URL("https://site.test/api/forgot-password");
    const body = JSON.stringify({ email: "rima@example.com" });
    const request = new Request(url, { method: "POST", headers: { "cf-connecting-ip": ip }, body });
    const env = { LOGIN_LIMIT_BY_NETWORK: limiter, DATABASE_URL: "x", FILES: { put: async () => {} } } as unknown as Env;
    const context = { request, url, env, sql: sql as unknown as Sql, background: { waitUntil: () => {} } };
    return (await passwordResetRoutes["POST /api/forgot-password"](context)).status;
  }
  const stranger = [];
  for (let i = 0; i < 8; i++) stranger.push(await ask("1.1.1.1"));
  assert.deepEqual(stranger, [200, 200, 200, 429, 429, 429, 429, 429]);
  assert.equal(await ask("2.2.2.2"), 200);
  // Many networks together still have an end: 4 mails are sent already.
  let sent = 4;
  for (let i = 0; i < 40; i++) if (await ask(`3.3.3.${i}`) === 200) sent++;
  assert.equal(sent, 24);
});

test("reading is tried twice, a change only once, and the reason is kept without the database address", async (t) => {
  const lines: string[] = [];
  t.mock.method(console, "error", (...parts: unknown[]) => void lines.push(parts.join(" ")));
  const address = "postgresql://user:secret@db.test/x";
  let calls = 0;
  const fetchMock = t.mock.method(globalThis, "fetch", async () => {
    calls++;
    throw new Error(`no answer from ${address}`);
  });
  const kept: string[] = [];
  const env = {
    DATABASE_URL: address,
    REQUEST_LIMIT: { limit: async () => ({ success: true }) },
    FILES: { put: async (_key: string, value: string) => void kept.push(value) },
  } as unknown as Env;
  const headers = { cookie: `__Host-session=${"x".repeat(43)}`, origin: "https://site.test" };
  async function callSite(method: string, path: string) {
    const waiting: Promise<unknown>[] = [];
    calls = 0;
    const request = new Request(`https://site.test${path}`, { method, headers });
    const { status } = await worker.fetch(request, env, { waitUntil: (work) => void waiting.push(work) });
    const callsBefore = calls;
    await Promise.all(waiting);
    return { status, calls: callsBefore };
  }
  const read = await callSite("GET", "/api/me");
  const change = await callSite("POST", "/api/members");
  assert.equal(read.status, 500);
  assert.equal(read.calls, 2 * change.calls);
  assert.equal(kept.length, 2);
  assert.ok(![...lines, ...kept].some((text) => text.includes("secret")), lines.join());
  fetchMock.mock.restore();
});

test("only admins and district officers have a district limit", () => {
  const user = { id: "a", fullName: "A", tokenHash: "", districtId: null };
  assert.equal(readDistrictLimit({ ...user, roles: ["admin"] }), null);
  assert.equal(readDistrictLimit({ ...user, roles: ["district_association"], districtId: "d" }), "d");
  assert.throws(() => readDistrictLimit({ ...user, roles: ["archer"] }));
});

test("a new try after a rejection saves the role and the name in one statement", async () => {
  const known = { id: "a", password_hash: await hashPassword("right"), isRejected: true };
  const writes: string[] = [];
  const sql = async (parts: TemplateStringsArray) => {
    const text = parts.join("?");
    if (/\b(insert|update)\b/.test(text)) writes.push(text);
    return [known];
  };
  const account = { fullName: "New", email: "a@b.com", password: "right" };
  const isSaved = await registerAccount(sql as unknown as Sql, account, { role: "fan", answers: {}, files: {} });
  assert.equal(isSaved, true);
  assert.equal(writes.length, 1);
  assert.match(writes[0], /full_name/);
});

test("documents are deleted only when it is known that no record uses them", async (t) => {
  t.mock.method(console, "error", () => {});
  const added = { photo: { key: "new", type: "image/png" } };
  const replaced = { photo: { key: "old", type: "image/png" } };
  async function listDeleted(save: () => Promise<boolean>) {
    const deleted: string[] = [];
    const bucket = { delete: async (keys: string[]) => void deleted.push(...keys) } as unknown as Bucket;
    await saveWithFiles(bucket, { added, replaced }, save).catch(() => {});
    return deleted.join();
  }
  assert.equal(await listDeleted(async () => true), "old");
  assert.equal(await listDeleted(async () => false), "new");
  assert.equal(await listDeleted(() => Promise.reject(Object.assign(new Error(), { code: "23505" }))), "new");
  assert.equal(await listDeleted(() => Promise.reject(new Error("connection lost"))), "");
});

test("a new role reuses the first known answer, and identity papers from one record only", () => {
  const record = (id: string, details: object, names: string[]) => ({
    id, role: "x", status: "active", rejectReason: null, filesVersion: "v", details: { ...details },
    files: Object.fromEntries(names.map((name) => [name, { key: `${id}-${name}`, type: "image/png" }])),
  });
  const newest = record("new", { identityType: "Passport", phone: "1" }, ["identityFront"]);
  const oldest = record("old", { identityType: "Voter ID card", phone: "2", dob: "2000-01-31" }, ["identityBack", "photo"]);
  const { answers, files } = mergeKnown(listFields("archer"), [newest, oldest]);
  assert.deepEqual([answers.phone, answers.dob, answers.identityType], ["1", "2000-01-31", "Passport"]);
  assert.equal(files.identityFront.key, "new-identityFront");
  assert.ok(!("identityBack" in files), "the back of another document");
  assert.deepEqual(pickReused(files, ["photo", "password"]), { photo: { key: "old-photo", type: "image/png" } });
  assert.deepEqual(pickReused(files, "photo"), {});
});

test("the last paid day still counts, in Indian time", () => {
  // 20:00 in London on 31 December is already 1 January in India.
  assert.equal(readDay(Date.parse("2026-12-31T20:00:00Z")), "2027-01-01");
  assert.equal(isPaid("2027-01-01", "2027-01-01"), true);
  assert.equal(isPaid("2026-12-31", "2027-01-01"), false);
  assert.equal(isPaid(null), false);
});

test("the next year can be paid from 1 November", () => {
  const october = Date.parse("2027-10-31T06:00:00Z");
  const november = Date.parse("2027-11-01T06:00:00Z");
  assert.equal(canPay(null, october), true);
  assert.equal(canPay("2027-12-31", october), false);
  assert.equal(canPay("2027-12-31", november), true);
  assert.equal(canPay("2028-12-31", november), false);
});

test("only someone new has to pay before the approval", () => {
  const waiting = { status: "pending", memberId: null, paidUntil: null };
  assert.equal(mustPayFirst(waiting, true), true);
  assert.equal(mustPayFirst(waiting, false), false);
  assert.equal(mustPayFirst({ ...waiting, paidUntil: "2026-12-31" }, true), false);
  assert.equal(mustPayFirst({ ...waiting, memberId: "AAA-00001" }, true), false);
  assert.equal(mustPayFirst({ ...waiting, status: "active" }, true), false);
});

test("every membership ends on 31 December", () => {
  assert.equal(findNextEnd(null, "2027-01-01"), "2027-12-31");
  assert.equal(findNextEnd(null, "2027-12-30"), "2027-12-31");
  assert.equal(findNextEnd("2027-12-31", "2027-11-01"), "2028-12-31");
  assert.equal(findNextEnd("2024-12-31", "2027-05-05"), "2027-12-31");
});

test("only a message signed with the webhook secret is from Razorpay", () => {
  const body = '{"event":"order.paid"}';
  // Made with: printf '{"event":"order.paid"}' | openssl dgst -sha256 -hmac secret
  const signature = "4a917a93c89c25faf8a35c3c2092a5f9f9930af7ac8a2a21128e4e9fe68af6a8";
  assert.equal(isSignedByRazorpay(body, signature, "secret"), true);
  assert.equal(isSignedByRazorpay(`${body} `, signature, "secret"), false);
  assert.equal(isSignedByRazorpay(body, signature, "other"), false);
  assert.equal(isSignedByRazorpay(body, null, "secret"), false);
});

test("messages from Razorpay are still read after the fee was switched off", async () => {
  const body = '{"event":"order.paid"}';
  const signature = "4a917a93c89c25faf8a35c3c2092a5f9f9930af7ac8a2a21128e4e9fe68af6a8";
  const send = (text: string, env: Partial<Env>) => {
    const url = new URL("https://site.test/api/payment/webhook");
    const headers = { "x-razorpay-signature": signature };
    const request = new Request(url, { method: "POST", body: text, headers });
    const background = { waitUntil: () => {} };
    return receiveMessage({ request, url, env: env as Env, sql: null as unknown as Sql, background });
  };
  assert.equal((await send(body, { RAZORPAY_WEBHOOK_SECRET: "secret" })).status, 200);
  assert.equal((await send(body, {})).status, 503);
  assert.equal((await send("x".repeat(100_001), { RAZORPAY_WEBHOOK_SECRET: "secret" })).status, 413);
});

test("a decision email names the role, the member ID or the reason, and where to go next", () => {
  const member = { fullName: "Rima Das", role: "team_official" as const, memberId: "AAA-00001", reason: null, otherStatuses: [], hasFee: false };
  const approved = describeDecision("active", member).lines.join(" ");
  assert.match(approved, /Team Official is approved.*AAA-00001.*\/login/);
  const sentBack = describeDecision("rejected", { ...member, reason: "Photo is dark" }).lines.join(" ");
  assert.match(sentBack, /Reason: Photo is dark.*\/register\/team-official/);
  assert.doesNotMatch(describeDecision("suspended", member).lines.join(" "), /Reason/);
  const refused = (isFeeReturned: boolean) => {
    return describeDecision("refused", { ...member, reason: "Not from Assam", isFeeReturned }).lines.join(" ");
  };
  assert.match(refused(true), /did not accept.*Not from Assam.*returned in full/);
  assert.doesNotMatch(refused(false), /returned|\/register/);
});

test("someone with another role gets a way to correct this one that really works", () => {
  const member = { fullName: "Rima", role: "coach" as const, memberId: null, reason: "Dark photo" };
  const explain = (otherStatuses: string[], hasFee = false) => {
    return describeDecision("rejected", { ...member, otherStatuses, hasFee }).lines.join(" ");
  };
  assert.match(explain(["rejected"]), /\/register\/coach[^]*Send only one of the two forms/);
  assert.doesNotMatch(explain([]), /only one/);
  assert.match(explain(["active", "pending"]), /log in.*\/login/);
  assert.match(explain(["pending"]), /still being checked/);
  assert.match(explain(["suspended", "pending"]), /suspended.*Write to/);
  // With a yearly fee, someone who waits can log in.
  assert.match(explain(["pending"], true), /log in.*\/login/);
  assert.match(explain(["suspended", "pending"], true), /log in.*\/login/);
  assert.match(explain(["rejected"], true), /\/register\/coach[^]*Then log in/);
  assert.doesNotMatch(explain(["rejected"], true), /Once it is approved/);
  for (const others of [["active"], ["pending"], ["suspended"]]) assert.doesNotMatch(explain(others), /\/register/);
});

test("the email about a decision is sent even if the rest of the request fails", async (t) => {
  t.mock.method(console, "error", () => {});
  const id = "00000000-0000-4000-8000-000000000000";
  const admin = { id: "a", full_name: "Admin", roles: ["admin"], district_id: null };
  const member = { email: "rima@example.com", fullName: "Rima", role: "coach", memberId: null, reason: "Dark", otherStatuses: ["active"] };
  const answerSql = (parts: TemplateStringsArray) => {
    const text = parts.join("?");
    if (text.includes("from sessions")) return Promise.resolve([admin]);
    if (text.includes("set status =")) return Promise.resolve([{ id }]);
    if (text.includes('as "otherStatuses"')) return Promise.resolve([member]);
    if (text.includes('as "archerName"')) return Promise.reject(new Error("connection lost"));
    return Promise.resolve([]);
  };
  const sql = Object.assign(answerSql, { transaction: (queries: Promise<object[]>[]) => Promise.all(queries) });
  const sent: { text: string }[] = [];
  const waiting: Promise<unknown>[] = [];
  const env = { DATABASE_URL: "x", EMAIL: { send: async (message: { text: string }) => void sent.push(message) } };
  const url = new URL("https://site.test/api/members");
  const headers = { cookie: `__Host-session=${"x".repeat(43)}` };
  const body = JSON.stringify({ id, decision: "rejected", reason: "Dark", version: "v" });
  const answer = memberRoutes["POST /api/members"]({
    request: new Request(url, { method: "POST", headers, body }),
    url,
    env: env as unknown as Env,
    sql: sql as unknown as Sql,
    background: { waitUntil: (work) => void waiting.push(work) },
  });
  await assert.rejects(answer, /connection lost/);
  await Promise.all(waiting);
  assert.equal(sent.length, 1);
  assert.match(sent[0].text, /^Dear Rima,[^]*\/login/);
});

test("one part of the Health tab that cannot be read does not hide the others", async () => {
  const admin = { id: "a", full_name: "Admin", roles: ["admin"], district_id: null };
  const sql = (parts: TemplateStringsArray) => {
    const text = parts.join("?");
    if (text.includes("from sessions")) return Promise.resolve([admin]);
    if (text.includes("from problems")) return Promise.reject(new Error("too slow"));
    return Promise.resolve([{ bytes: 1, files: null, paiseYear: 0 }]);
  };
  const env = { DATABASE_URL: "x", FILES: { list: async () => ({ objects: [], truncated: false }) } };
  const url = new URL("https://site.test/api/health");
  const response = await healthRoutes["GET /api/health"]({
    request: new Request(url, { headers: { cookie: `__Host-session=${"x".repeat(43)}` } }),
    url,
    env: env as unknown as Env,
    sql: sql as unknown as Sql,
    background: { waitUntil: () => {} },
  });
  const health = await response.json();
  assert.equal(health.problems, null);
  assert.ok(health.numbers.length > 0);
  assert.match(health.checks.at(-1).detail, /too slow/);
});

test("a broken storage is reported once a minute, not once for each visitor", async (t) => {
  const lines: string[] = [];
  t.mock.method(console, "error", (...parts: unknown[]) => void lines.push(parts.join(" ")));
  const fetchMock = t.mock.method(globalThis, "fetch", async () => Promise.reject(new Error("no database here")));
  const env = {
    DATABASE_URL: "postgresql://user:secret@db.test/x",
    FILES: { get: () => Promise.reject(new Error("storage is down")), put: async () => null },
  } as unknown as Env;
  const waiting: Promise<unknown>[] = [];
  const paths = ["/api/content", "/api/results", "/api/files/00000000-0000-4000-8000-000000000000.png"];
  for (const path of paths) {
    const request = new Request(`https://site.test${path}`);
    const { status } = await worker.fetch(request, env, { waitUntil: (work) => void waiting.push(work) });
    assert.equal(status, 500);
  }
  await Promise.all(waiting);
  assert.equal(lines.filter((line) => line.includes("storage is down")).length, 1);
  fetchMock.mock.restore();
});

test("a failed email is reported by its code, without the address", async (t) => {
  t.mock.method(console, "error", () => {});
  t.mock.method(globalThis, "fetch", async () => Promise.reject(new Error("down")));
  const kept: string[] = [];
  const failure = Object.assign(new Error("rima@example.com is suppressed"), { code: "E_RECIPIENT_SUPPRESSED" });
  const env = {
    DATABASE_URL: "postgresql://user:secret@db.test/x",
    EMAIL: { send: () => Promise.reject(failure) },
    FILES: { put: async (_key: string, value: string) => void kept.push(value) },
  } as unknown as Env;
  const waiting: Promise<unknown>[] = [];
  const background = { waitUntil: (work: Promise<unknown>) => void waiting.push(work) };
  const letter = { to: "rima@example.com", about: "registration 7", subject: "Hello", lines: ["Text"] };
  sendLater(env, background, "password link", async () => letter);
  // The report itself is added while the first one runs.
  for (const work of waiting) await work;
  assert.equal(kept.length, 1);
  assert.match(kept[0], /email-failed.*password link for registration 7: E_RECIPIENT_SUPPRESSED/);
  assert.ok(!kept[0].includes("rima@example.com"));
});
