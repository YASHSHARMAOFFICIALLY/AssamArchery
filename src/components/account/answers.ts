import type { Member } from "@/components/account/types";
import { formatDate } from "@/lib/utils";
import type { Field } from "@/lib/registration";

/** One answer of a member as text. Empty when the question was not answered. */
export function showAnswer({ details }: Pick<Member, "details">, { name, kind }: Field) {
  const value = details[name];
  if (value === undefined) return "";
  if (Array.isArray(value)) return value.join(", ");
  return kind === "date" ? formatDate(value) : value;
}
