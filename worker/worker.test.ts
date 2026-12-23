import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { roleLabels } from "../src/lib/roles.ts";
import { hashPassword, verifyPassword } from "./password.ts";
import { readCredentials, readNetwork } from "./request.ts";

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

  const tooLarge = JSON.stringify({ login: "a", password: "b", extra: "x".repeat(3000) });
  const badBodies = ["", "null", "[]", "{", '{"login":1,"password":"b"}', '{"login":"a\\u0000","password":"b"}', tooLarge];
  for (const body of badBodies) assert.equal(await readCredentials(loginRequest(body)), null, body.slice(0, 40));
});

test("one IPv6 customer counts as one network", () => {
  assert.equal(readNetwork(requestFrom("203.0.113.9")), "203.0.113.9");
  assert.equal(readNetwork(requestFrom("2001:db8:1:2:aaaa::1")), "2001:db8:1:2");
  assert.equal(readNetwork(requestFrom("2001:db8:1:2:3:4:5:6")), "2001:db8:1:2");
  assert.equal(readNetwork(requestFrom("2001:db8::1")), "2001:db8:0:0");
});

test("the database allows exactly the roles in the code", () => {
  const schema = readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8");
  const [, list] = schema.match(/check \(role in \(([^)]+)\)/) ?? [];
  const roles = [...list.matchAll(/'(\w+)'/g)].map((match) => match[1]);
  assert.deepEqual(roles.toSorted(), Object.keys(roleLabels).toSorted());
});
