import { isFile, listFields, MAX_FILE_MEGABYTES } from "@/lib/registration";
import type { PublicRole } from "@/lib/registration";
import { shrinkImage } from "@/lib/shrink-image";

/**
 * Sorts what was typed into plain answers and files. Phone photos are made smaller first.
 * "problem" is a message for the person when a file is too large.
 */
export async function readRegistration(form: HTMLFormElement, role: PublicRole) {
  const entries = new FormData(form);
  const answers: Record<string, unknown> = Object.fromEntries(
    [...entries].filter(([, value]) => typeof value === "string"),
  );
  const files: Record<string, File> = {};
  for (const field of listFields(role)) {
    const all = entries.getAll(field.name);
    if (field.kind === "checks") answers[field.name] = all;
    if (field.isList) answers[field.name] = all.filter((text) => String(text).trim()).join(", ");
    const [value] = all;
    // One after the other: a phone may not have the memory to open many photos at once.
    if (isFile(field) && value instanceof File && value.size > 0) files[field.name] = await shrinkImage(value);
  }
  const tooLarge = listFields(role).find(({ name }) => files[name]?.size > MAX_FILE_MEGABYTES * 1_000_000);
  const problem = tooLarge && `${tooLarge.label} is larger than ${MAX_FILE_MEGABYTES} MB. Please choose a smaller file.`;
  return { answers, files, problem };
}
