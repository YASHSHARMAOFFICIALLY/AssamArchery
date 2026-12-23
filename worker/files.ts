import { isFile, isShown, listFields } from "../src/lib/registration.ts";
import type { Answers, PublicRole } from "../src/lib/registration.ts";

type StoredObject = { body: ReadableStream };

/** The part of a Cloudflare R2 bucket this site uses. */
export type Bucket = {
  put(key: string, value: ArrayBuffer | string, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
  get(key: string): Promise<StoredObject | null>;
  delete(keys: string | string[]): Promise<void>;
};

export type StoredFile = { key: string; type: string };
export type StoredFiles = Record<string, StoredFile>;
type CheckedFile = { name: string; type: string; bytes: ArrayBuffer };

const MAX_FILE_BYTES = 3_000_000;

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
export async function checkFile(value: unknown, label: string, allowPdf: boolean) {
  if (!(value instanceof File) || value.size === 0) return `Please add: ${label}.`;
  if (value.size > MAX_FILE_BYTES) return `${label} is larger than 3 MB.`;
  const bytes = await value.arrayBuffer();
  const type = detectType(bytes);
  if (!type || (type === "application/pdf" && !allowPdf)) {
    return `${label} must be a JPG, PNG${allowPdf ? ", WebP or PDF" : " or WebP"} file.`;
  }
  return { type, bytes };
}

/** Returns the checked files for this role, or a message. */
export async function checkFiles(role: PublicRole, answers: Answers, form: FormData) {
  const files: CheckedFile[] = [];
  for (const field of listFields(role)) {
    if (!isFile(field) || !isShown(field, answers)) continue;
    const value = form.get(field.name);
    const isEmpty = !(value instanceof File) || value.size === 0;
    if (isEmpty && field.isOptional) continue;
    const file = await checkFile(value, field.label, field.kind === "document");
    if (typeof file === "string") return file;
    files.push({ name: field.name, ...file });
  }
  return files;
}

export async function storeFiles(bucket: Bucket, files: CheckedFile[]) {
  const folder = `members/${crypto.randomUUID()}`;
  const stored: StoredFiles = {};
  for (const { name, type } of files) stored[name] = { key: `${folder}/${name}`, type };
  await Promise.all(files.map(({ name, type, bytes }) => {
    return bucket.put(stored[name].key, bytes, { httpMetadata: { contentType: type } });
  }));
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
    "X-Robots-Tag": "noindex",
  });
  // Chrome cannot show a PDF under this policy, and its PDF viewer is already isolated.
  if (file.type !== "application/pdf") headers.set("Content-Security-Policy", "default-src 'none'; sandbox");
  return new Response(object.body, { headers });
}
