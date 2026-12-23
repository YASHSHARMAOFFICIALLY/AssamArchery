import { fileUrl } from "@/components/account/types";
import type { Member } from "@/components/account/types";
import { isFile, listFields } from "@/lib/registration";
import type { PublicRole } from "@/lib/registration";
import { formatDate } from "@/lib/utils";

/** Everything a member wrote and uploaded, in the order of the registration form. */
export function MemberDetails({ member }: { member: Member }) {
  const fields = listFields(member.role as PublicRole);
  const answers = fields.filter((field) => member.details[field.name] !== undefined);
  const documents = fields.filter((field) => isFile(field) && member.files.includes(field.name));

  function showAnswer(name: string, kind: string) {
    const value = member.details[name];
    if (Array.isArray(value)) return value.join(", ");
    return kind === "date" ? formatDate(value) : value;
  }

  return (
    <div className="text-sm/[22px]">
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
        {answers.map(({ name, label, kind }) => (
          <div key={name} className="min-w-0">
            <dt className="text-body">{label}</dt>
            <dd className="font-medium wrap-anywhere text-ink">{showAnswer(name, kind)}</dd>
          </div>
        ))}
      </dl>
      {documents.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-x-5">
          {documents.map(({ name, label }) => (
            <li key={name}>
              <a
                href={fileUrl(member.id, name)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-10 items-center font-semibold text-primary underline"
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
