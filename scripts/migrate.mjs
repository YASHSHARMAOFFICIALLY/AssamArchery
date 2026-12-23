// Applies the files in db/ that this database does not have yet, each one completely or not at all.
//
//   node --env-file=.dev.vars scripts/migrate.mjs
//   node --env-file=.prod.vars scripts/migrate.mjs
import { neon } from "@neondatabase/serverless";
import { readdirSync, readFileSync } from "node:fs";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is missing. Use --env-file.");
const sql = neon(process.env.DATABASE_URL);

await sql`create table if not exists migrations (name text primary key, applied_at timestamptz not null default now())`;
const applied = new Set((await sql`select name from migrations`).map((row) => row.name));

// The first file was applied by hand before this script existed.
const [{ exists }] = await sql`select to_regclass('public.users') is not null as exists`;
if (exists && !applied.has("001-login.sql")) {
  await sql`insert into migrations (name) values ('001-login.sql')`;
  applied.add("001-login.sql");
}

/** Splits a file into statements. The files hold no semicolons inside text or functions. */
function readStatements(file) {
  const text = readFileSync(new URL(`../db/${file}`, import.meta.url), "utf8");
  const withoutComments = text.replace(/--.*$/gm, "");
  return withoutComments.split(";").map((part) => part.trim()).filter(Boolean);
}

const files = readdirSync(new URL("../db/", import.meta.url)).filter((name) => name.endsWith(".sql")).sort();
for (const file of files) {
  if (applied.has(file)) continue;
  const statements = readStatements(file).map((statement) => sql.query(statement));
  await sql.transaction([...statements, sql`insert into migrations (name) values (${file})`]);
  console.log("applied", file);
}
console.log("database is up to date");
