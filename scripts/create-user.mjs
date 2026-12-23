// Creates a login with a strong random password, saved to a local file that git ignores.
//
//   node --env-file=.dev.vars scripts/create-user.mjs --email a@b.com --name "Full Name" --role coach
//   node --env-file=.dev.vars scripts/create-user.mjs --test-accounts
//
// Options: --username, --district "Name" (needed for district_association),
//          --status pending|active|rejected|suspended, --out <file>
import { neon } from "@neondatabase/serverless";
import { randomBytes } from "node:crypto";
import { appendFileSync, chmodSync } from "node:fs";
import { parseArgs } from "node:util";
import { hashPassword } from "../worker/password.ts";

const { values: options } = parseArgs({
  options: {
    email: { type: "string" },
    name: { type: "string" },
    role: { type: "string", multiple: true },
    username: { type: "string" },
    district: { type: "string" },
    status: { type: "string", default: "active" },
    out: { type: "string", default: ".accounts.dev" },
    "test-accounts": { type: "boolean", default: false },
  },
});

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is missing. Use --env-file.");
const sql = neon(process.env.DATABASE_URL);

async function findDistrict(name) {
  if (!name) return null;
  await sql`insert into district_associations (name) values (${name}) on conflict (name) do nothing`;
  const [district] = await sql`select id from district_associations where name = ${name}`;
  return district.id;
}

async function createUser({ email, name, roles, username, district, status }) {
  const login = email.toLowerCase();
  const password = randomBytes(12).toString("base64url");
  const passwordHash = await hashPassword(password);
  const districtId = await findDistrict(district);

  // One statement, so a wrong role cannot leave a half-made user behind.
  const created = await sql`
    with new_user as (
      insert into users (email, username, full_name, password_hash)
      values (${login}, ${username?.toLowerCase() ?? null}, ${name}, ${passwordHash})
      on conflict (email) do nothing
      returning id
    )
    insert into user_roles (user_id, role, status, district_association_id)
    select new_user.id, role, ${status}, ${districtId}
    from new_user, unnest(${roles}::text[]) as role
    returning role
  `;
  if (created.length === 0) {
    console.log(`exists already, unchanged: ${login}`);
    return;
  }
  appendFileSync(options.out, `${JSON.stringify({ login, username, roles, status, password })}\n`);
  chmodSync(options.out, 0o600);
  console.log(`created ${login} (${roles.join(", ")}, ${status}). Password saved in ${options.out}`);
}

const testUsers = [
  { key: "admin", roles: ["admin"], username: "test-admin" },
  { key: "district", roles: ["district_association"], district: "Sample District Association" },
  { key: "archer", roles: ["archer"] },
  { key: "coach", roles: ["coach"] },
  { key: "team", roles: ["team_official"] },
  { key: "technical", roles: ["technical_official"] },
  { key: "escort", roles: ["escort_attendant"] },
  { key: "fan", roles: ["fan"] },
  { key: "two-roles", roles: ["archer", "coach"] },
  { key: "pending", roles: ["archer"], status: "pending" },
  { key: "rejected", roles: ["archer"], status: "rejected" },
];

if (options["test-accounts"]) {
  for (const { key, ...user } of testUsers) {
    await createUser({ status: "active", ...user, email: `${key}@example.test`, name: `Test ${key}` });
  }
} else {
  if (!options.email || !options.name || !options.role) throw new Error("Needs --email, --name and --role");
  await createUser({ ...options, roles: options.role });
}
