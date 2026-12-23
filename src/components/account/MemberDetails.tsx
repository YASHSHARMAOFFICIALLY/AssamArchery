import { FileText } from "lucide-react";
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
        <ul className="mt-5 grid grid-cols-2 gap-[15px] sm:grid-cols-3 lg:grid-cols-5">
          {documents.map(({ name, label }) => (
            <li key={name}>
              <a href={fileUrl(member.id, name)} target="_blank" rel="noreferrer" className="group block text-center">
                <span className="grid h-[110px] place-items-center overflow-hidden rounded-[10px] border border-line bg-card p-[5px] transition-colors group-hover:border-primary">
                  {member.images.includes(name) ? (
                    // eslint-disable-next-line @next/next/no-img-element -- a private file, not a site image
                    <img src={fileUrl(member.id, name)} alt="" loading="lazy" className="h-[98px] w-full object-contain" />
                  ) : (
                    <FileText aria-hidden strokeWidth={1.25} className="size-12 text-brand-red" />
                  )}
                </span>
                <span className="mt-2 block text-[13px]/[17px] font-medium text-ink group-hover:underline">{label}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
