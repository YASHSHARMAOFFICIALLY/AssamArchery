// Creates a login, or resets its password. The strong random password is saved to a local
// file that git ignores: .accounts.dev for the test database, .accounts.prod for the live one.
//
//   node --env-file=.dev.vars scripts/create-user.mjs --test-accounts
//   node --env-file=.prod.vars scripts/create-user.mjs --email a@b.com --name "Full Name" --role coach
//   node --env-file=.prod.vars scripts/create-user.mjs --email a@b.com --reset-password
//
// Options: --username, --district "Name" (needed for district_association),
//          --status pending|active|rejected|suspended
import { neon } from "@neondatabase/serverless";
import { randomBytes } from "node:crypto";
import { appendFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { districts } from "../src/lib/registration.ts";
import { hashPassword } from "../worker/password.ts";

const { values: options } = parseArgs({
  options: {
    email: { type: "string" },
    name: { type: "string" },
    role: { type: "string", multiple: true },
    username: { type: "string" },
    district: { type: "string" },
    status: { type: "string", default: "active" },
    "reset-password": { type: "boolean", default: false },
    "test-accounts": { type: "boolean", default: false },
  },
});

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is missing. Use --env-file.");
const sql = neon(process.env.DATABASE_URL);

// Anything not marked as a test database is treated as live.
const isTestDatabase = process.env.TEST_DATABASE === "1";
const passwordFile = isTestDatabase ? ".accounts.dev" : ".accounts.prod";

/** Saved before the database changes, so a failed write can never lose a password. */
function savePassword(account) {
  appendFileSync(passwordFile, `${JSON.stringify(account)}\n`, { mode: 0o600 });
}

const makePassword = () => randomBytes(12).toString("base64url");

async function findDistrict(name) {
  if (!name) return null;
  await sql`insert into district_associations (name) values (${name}) on conflict (name) do nothing`;
  const [district] = await sql`select id from district_associations where name = ${name}`;
  return district.id;
}

async function createUser({ email, name, roles, username, district, status }) {
  const login = email.toLowerCase();
  const existing = await sql`select id from users where email = ${login}`;
  if (existing.length > 0) {
    console.log(`exists already, unchanged: ${login}`);
    return;
  }

  const password = makePassword();
  savePassword({ login, username, roles, status, password });
  const passwordHash = await hashPassword(password);
  const districtId = await findDistrict(district);

  // One statement, so a wrong role cannot leave a half-made user behind.
  await sql`
    with new_user as (
      insert into users (email, username, full_name, password_hash)
      values (${login}, ${username?.toLowerCase() ?? null}, ${name}, ${passwordHash})
      returning id
    )
    insert into user_roles (user_id, role, status, district_association_id)
    select new_user.id, role, ${status}, ${districtId}
    from new_user, unnest(${roles}::text[]) as role
  `;
  console.log(`created ${login} (${roles.join(", ")}, ${status}). Password saved in ${passwordFile}`);
}

async function resetPassword(email) {
  const login = email.toLowerCase();
  const [user] = await sql`select id from users where email = ${login}`;
  if (!user) throw new Error(`No account for ${login}`);

  const password = makePassword();
  savePassword({ login, resetAt: new Date().toISOString(), password });
  // Signs the person out everywhere, in case someone else had the old password.
  await sql.transaction([
    sql`update users set password_hash = ${await hashPassword(password)} where id = ${user.id}`,
    sql`delete from sessions where user_id = ${user.id}`,
    sql`delete from password_resets where user_id = ${user.id}`,
  ]);
  console.log(`new password for ${login} saved in ${passwordFile}. All its sessions are closed.`);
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
  { key: "executive", roles: ["executive_member"] },
  { key: "two-roles", roles: ["archer", "coach"] },
  { key: "pending", roles: ["archer"], status: "pending" },
  { key: "rejected", roles: ["archer"], status: "rejected" },
];

if (options["reset-password"]) {
  if (!options.email) throw new Error("Needs --email");
  await resetPassword(options.email);
} else if (options["test-accounts"]) {
  if (!isTestDatabase) throw new Error("Test accounts are only for the test database.");
  for (const { key, ...user } of testUsers) {
    await createUser({ status: "active", ...user, email: `${key}@example.test`, name: `Test ${key}` });
  }
} else {
  if (!options.email || !options.name || !options.role) throw new Error("Needs --email, --name and --role");
  if (options.district && !districts.includes(options.district)) {
    throw new Error(`Unknown district. Use one of: ${districts.join(", ")}`);
  }
  await createUser({ ...options, roles: options.role });
}
