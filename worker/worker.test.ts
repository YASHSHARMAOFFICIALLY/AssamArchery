import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { readContentForm } from "../src/lib/content.ts";
import { toCsv } from "../src/lib/csv.ts";
import { groupByEvent, readResults } from "../src/lib/results.ts";
import { districts, isMinor, isShown, listFields } from "../src/lib/registration.ts";
import { publicRoles, roleLabels } from "../src/lib/roles.ts";
import { hashPassword, verifyPassword } from "./password.ts";
import { checkAnswers } from "./answers.ts";
import { detectType } from "./files.ts";
import { readAccount, readCredentials, readNetwork, readRole } from "./request.ts";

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
  const schema = readFileSync(new URL("../db/001-login.sql", import.meta.url), "utf8");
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
  const good = { entryId: "a", place: 1, score: 0 };
  assert.deepEqual(readResults([good]), [good]);
  assert.deepEqual(readResults([{ ...good, place: null, score: null }]), [{ entryId: "a", place: null, score: null }]);
  const bad = [{ place: 0 }, { place: 1.5 }, { place: "1" }, { score: -1 }, { score: 10000 }, { score: undefined }];
  for (const part of bad) assert.equal(readResults([{ ...good, ...part }]), null, JSON.stringify(part));
  for (const list of [null, [], [null], [good, good]]) assert.equal(readResults(list), null);
});

test("archers are grouped by category and gender", () => {
  const man = { category: "Recurve", gender: "Male" };
  const woman = { category: "Recurve", gender: "Female" };
  assert.deepEqual(groupByEvent([woman, man, man]), [["Recurve Men", [man, man]], ["Recurve Women", [woman]]]);
});
