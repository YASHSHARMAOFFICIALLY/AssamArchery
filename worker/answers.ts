import { isFile, isShown, MAX_LIST_LENGTH } from "../src/lib/registration.ts";
import type { Answers, Field } from "../src/lib/registration.ts";

const CONTROL_CHARACTERS = /\p{Cc}/u;
const PATTERNS: Partial<Record<Field["kind"], RegExp>> = {
  phone: /^[6-9]\d{9}$/,
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  pin: /^[1-9]\d{5}$/,
  digits4: /^[A-Za-z0-9]{4}$/,
  number: /^\d{1,6}$/,
  // A page of this site, or a secure address. Never "javascript:" or "//other-site".
  link: /^(\/(?!\/)|https:\/\/)[^\s\\]*$/,
};

function isRealDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return false;
  return date.getUTCFullYear() >= 1900;
}

function isValid(field: Field, value: string) {
  // The database cannot store a zero character.
  if (field.kind === "textarea") return !value.includes("\0") && value.length <= (field.maxLength ?? 1000);
  const maxLength = field.isList ? MAX_LIST_LENGTH : 150;
  if (value.length > maxLength || CONTROL_CHARACTERS.test(value)) return false;
  if (field.kind === "anyDate") return isRealDate(value);
  if (field.kind === "date") return isRealDate(value) && new Date(value) <= new Date();
  if (field.kind === "year") return /^\d{4}$/.test(value) && +value >= 1900 && +value <= new Date().getFullYear();
  if (field.kind === "select") return field.options?.includes(value) ?? false;
  return PATTERNS[field.kind]?.test(value) ?? true;
}

/** Keeps only the known answers. Returns a message when one is missing or wrong. */
export function checkAnswers(fields: Field[], input: Record<string, unknown>): Answers | string {
  const answers: Answers = {};
  for (const field of fields) {
    if (isFile(field) || !isShown(field, input)) continue;
    const value = input[field.name];

    if (field.kind === "checks") {
      const chosen = field.options?.filter((option) => Array.isArray(value) && value.includes(option)) ?? [];
      if (chosen.length === 0) return `Choose at least one: ${field.label}.`;
      answers[field.name] = chosen;
      continue;
    }
    const text = typeof value === "string" ? value.trim() : "";
    if (!text && field.isOptional) continue;
    if (!text) return `Please fill in: ${field.label}.`;
    if (!isValid(field, text)) return `Please correct: ${field.label}.`;
    answers[field.name] = text;
  }
  return answers;
}
