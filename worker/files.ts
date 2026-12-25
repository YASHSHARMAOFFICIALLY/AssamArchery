import { isFile, isShown, MAX_FILE_MEGABYTES } from "../src/lib/registration.ts";
import type { Answers, Field } from "../src/lib/registration.ts";

type StoredObject = { body: ReadableStream };
type PutOptions = { httpMetadata?: { contentType?: string }; onlyIf?: { etagMatches: string } };

/** The part of a Cloudflare R2 bucket this site uses. */
export type Bucket = {
  /** Gives null when the onlyIf condition fails. */
  put(key: string, value: ArrayBuffer | string, options?: PutOptions): Promise<object | null>;
  head(key: string): Promise<{ etag: string } | null>;
  get(key: string): Promise<StoredObject | null>;
  delete(keys: string | string[]): Promise<void>;
};

export type StoredFile = { key: string; type: string };
export type StoredFiles = Record<string, StoredFile>;
type CheckedFile = { name: string; type: string; bytes: ArrayBuffer };

/** Reads the real type from the first bytes. The name and type sent by a browser can be faked. */
export function detectType(bytes: ArrayBuffer) {
  const head = String.fromCharCode(...new Uint8Array(bytes.slice(0, 12)));
  if (head.startsWith("\xFF\xD8\xFF")) return "image/jpeg";
  if (head.startsWith("\x89PNG\r\n\x1A\n")) return "image/png";
  if (head.startsWith("RIFF") && head.slice(8) === "WEBP") return "image/webp";
  if (head.startsWith("%PDF-")) return "application/pdf";
  return null;
}

/** Returns the file's bytes and type, or a message that says what is wrong with it. */
export async function checkFile(value: unknown, label: string, allowPdf: boolean, maxMegabytes: number) {
  if (!(value instanceof File) || value.size === 0) return `Please add: ${label}.`;
  if (value.size > maxMegabytes * 1_000_000) return `${label} is larger than ${maxMegabytes} MB.`;
  const bytes = await value.arrayBuffer();
  const type = detectType(bytes);
  if (!type || (type === "application/pdf" && !allowPdf)) {
    return `${label} must be a JPG, PNG${allowPdf ? ", WebP or PDF" : " or WebP"} file.`;
  }
  return { type, bytes };
}

type FileRules = { maxMegabytes?: number; /** Files kept when no new one is sent. */ existing?: StoredFiles };

/** Returns the checked files, or a message. */
export async function checkFiles(fields: Field[], answers: Answers, form: FormData, rules: FileRules = {}) {
  const { maxMegabytes = MAX_FILE_MEGABYTES, existing = {} } = rules;
  const files: CheckedFile[] = [];
  for (const field of fields) {
    if (!isFile(field) || !isShown(field, answers)) continue;
    const value = form.get(field.name);
    const isEmpty = !(value instanceof File) || value.size === 0;
    if (isEmpty && (field.isOptional || existing[field.name])) continue;
    const file = await checkFile(value, field.label, field.kind === "document", maxMegabytes);
    if (typeof file === "string") return file;
    files.push({ name: field.name, ...file });
  }
  return files;
}

/** The saved files that stay: not replaced by a new one, and not an optional one that was removed. */
export function keepFiles(fields: Field[], existing: StoredFiles, added: StoredFiles, removed: unknown) {
  const names = Array.isArray(removed) ? removed : [];
  const optional = new Set(fields.filter(({ isOptional }) => isOptional).map(({ name }) => name));
  const isKept = (name: string) => !added[name] && !(names.includes(name) && optional.has(name));
  return Object.fromEntries(Object.entries(existing).filter(([name]) => isKept(name)));
}

/** The files of "before" that are no longer in "after". */
export function listDropped(before: StoredFiles, after: StoredFiles): StoredFiles {
  return Object.fromEntries(Object.entries(before).filter(([name, { key }]) => after[name]?.key !== key));
}

/** Reads stored files again, to store a second copy. Returns null if one of them is gone. */
export async function readStored(bucket: Bucket, files: StoredFiles): Promise<CheckedFile[] | null> {
  const copies = await Promise.all(Object.entries(files).map(async ([name, { key, type }]) => {
    const object = await bucket.get(key);
    return object && { name, type, bytes: await new Response(object.body).arrayBuffer() };
  }));
  return copies.every((copy) => copy !== null) ? copies : null;
}

/** Saves files under new random names. Only those in "public/" can be opened by everyone. */
export async function storeFiles(bucket: Bucket, folder: "members" | "public", files: CheckedFile[]) {
  const stored: StoredFiles = {};
  for (const { name, type } of files) {
    stored[name] = { key: `${folder}/${crypto.randomUUID()}.${type.split("/")[1]}`, type };
  }
  const uploads = await Promise.allSettled(files.map(({ name, type, bytes }) => {
    return bucket.put(stored[name].key, bytes, { httpMetadata: { contentType: type } });
  }));
  const failure = uploads.find((upload) => upload.status === "rejected");
  if (failure) {
    await deleteFiles(bucket, stored);
    throw failure.reason;
  }
  return stored;
}

export async function deleteFiles(bucket: Bucket, files: StoredFiles) {
  const keys = Object.values(files).map(({ key }) => key);
  if (keys.length > 0) await bucket.delete(keys);
}

/** Sends a stored file. The policy stops an uploaded file from ever running code. */
export async function sendFile(bucket: Bucket, file: StoredFile, cacheControl: string) {
  const object = await bucket.get(file.key);
  if (!object) return null;
  const headers = new Headers({
    "Content-Type": file.type,
    "Cache-Control": cacheControl,
    "X-Content-Type-Options": "nosniff",
  });
  if (!file.key.startsWith("public/")) headers.set("X-Robots-Tag", "noindex");
  // Chrome cannot show a PDF under this policy, and its PDF viewer is already isolated.
  if (file.type !== "application/pdf") headers.set("Content-Security-Policy", "default-src 'none'; sandbox");
  return new Response(object.body, { headers });
}
