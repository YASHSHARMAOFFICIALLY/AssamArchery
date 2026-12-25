import { showAnswer } from "@/components/account/answers";
import { InfoBox, InfoRows } from "@/components/account/InfoBox";
import type { Row } from "@/components/account/InfoBox";
import { fileUrl } from "@/components/account/types";
import type { Member } from "@/components/account/types";
import { site } from "@/data/site";
import { isFile, registrationForms } from "@/lib/registration";
import type { Field, PublicRole } from "@/lib/registration";
import { roleLabels } from "@/lib/roles";

/** These two are shown as pictures. */
const pictures = ["photo", "signature"];

/** A document is only named here. Its number and its address stay out of the printed form. */
function toRow(member: Member, field: Field): Row {
  const isSent = isFile(field) && member.files.includes(field.name);
  return { label: field.label, value: isSent ? "Uploaded" : showAnswer(member, field) };
}

function Declaration({ member }: { member: Member }) {
  const { fullName, files, status } = member;
  return (
    <InfoBox title="Self Declaration">
      <p className="text-[13px]/[19px] text-body">
        I declare that the details and documents in this form are true and correct. I understand that false
        details can end my membership.
      </p>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-5 text-[13px]/[17px]">
        <div>
          {files.includes("signature") && (
            // eslint-disable-next-line @next/next/no-img-element -- a private file, not a site image
            <img src={fileUrl(member, "signature")} alt="Signature" className="h-14 max-w-[180px] object-contain" />
          )}
          <p className="mt-1 font-medium text-ink">{fullName}</p>
        </div>
        {status === "active" && (
          <p className="text-body">
            Approved by
            <span className="block font-medium text-ink">{site.name}</span>
          </p>
        )}
      </div>
    </InfoBox>
  );
}

/** The registration form as it was sent, on screen and as the printed full profile. */
export function RegistrationRecord({ member }: { member: Member }) {
  const { role, memberId, fullName, email, files } = member;
  const sections = registrationForms[role as PublicRole].map(({ title, fields }) => ({
    title,
    rows: fields.filter(({ name }) => !pictures.includes(name)).map((field) => toRow(member, field)),
  }));
  const filled = sections.filter(({ rows }) => rows.some(({ value }) => value));
  const account = [{ label: "Name", value: fullName }, { label: "Email", value: email }];
  const columns = "md:grid-cols-2 print:grid-cols-2";

  return (
    <div className="grid gap-5">
      <div>
        <p className="hidden font-heading text-lg/[26px] font-semibold text-primary print:block">{site.name}</p>
        <p className="text-base/[24px] font-medium text-ink">{roleLabels[role]} registration</p>
        {memberId && (
          <p className="text-sm/[22px] text-body">
            Member ID: <span className="font-semibold text-primary">{memberId}</span>
          </p>
        )}
      </div>
      {filled.map(({ title, rows }, index) => (
        <InfoBox key={title} title={title}>
          {index === 0 ? (
            <div className="flex flex-col-reverse gap-4 md:flex-row print:flex-row">
              <InfoRows rows={[...account, ...rows]} className={`flex-1 content-start ${columns}`} />
              {files.includes("photo") && (
                // eslint-disable-next-line @next/next/no-img-element -- a private file, not a site image
                <img
                  src={fileUrl(member, "photo")}
                  alt={fullName}
                  className="h-[140px] w-28 shrink-0 rounded-md border border-line object-cover"
                />
              )}
            </div>
          ) : (
            <InfoRows rows={rows} className={columns} />
          )}
        </InfoBox>
      ))}
      <Declaration member={member} />
    </div>
  );
}
