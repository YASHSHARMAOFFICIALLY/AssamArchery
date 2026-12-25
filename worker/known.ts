import type { Answers, Field } from "../src/lib/registration.ts";
import type { StoredFile, StoredFiles } from "./files.ts";
import type { Sql } from "./session.ts";

export type OwnRecord = {
  id: string;
  role: string;
  status: string;
  rejectReason: string | null;
  details: Answers;
  files: StoredFiles;
  filesVersion: string;
};

/** Everything a person registered. The role they want to register comes first, then the newest. */
export async function listOwnRecords(sql: Sql, userId: string, role: string) {
  const rows = await sql`
    select id, role, status, reject_reason as "rejectReason", details, files,
      left(md5(files::text), 8) as "filesVersion"
    from user_roles
    where user_id = ${userId}
    order by (role = ${role}) desc, created_at desc
  `;
  return rows as OwnRecord[];
}

type KnownFile = StoredFile & { recordId: string; filesVersion: string };

const isIdentity = (name: string) => name.startsWith("identity");

/**
 * The answers and files that also fit another form. The first record that has one wins. The identity
 * questions are taken from one record only, so the back of one document never joins another's front.
 */
export function mergeKnown(fields: Field[], records: OwnRecord[]) {
  const answers: Answers = {};
  const files: Record<string, KnownFile> = {};
  const identityRecord = records.find(({ details }) => details.identityType);
  for (const { name } of fields) {
    const sources = isIdentity(name) && identityRecord ? [identityRecord] : records;
    const answered = sources.find(({ details }) => details[name] !== undefined);
    if (answered) answers[name] = answered.details[name];
    const uploaded = sources.find((record) => Object.hasOwn(record.files, name));
    if (uploaded) {
      files[name] = { ...uploaded.files[name], recordId: uploaded.id, filesVersion: uploaded.filesVersion };
    }
  }
  return { answers, files };
}

/** The known files this person chose to use again. */
export function pickReused(known: Record<string, KnownFile>, chosen: unknown): StoredFiles {
  const names = Array.isArray(chosen) ? chosen : [];
  const picked = Object.entries(known).filter(([name]) => names.includes(name));
  return Object.fromEntries(picked.map(([name, { key, type }]) => [name, { key, type }]));
}
