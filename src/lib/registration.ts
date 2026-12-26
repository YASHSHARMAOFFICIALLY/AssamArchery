import { readDay } from "./fees.ts";
import type { publicRoles } from "./roles.ts";

export type PublicRole = (typeof publicRoles)[number];

export type Field = {
  name: string;
  label: string;
  kind:
    | "text" | "textarea" | "phone" | "email" | "pin" | "digits4" | "number" | "link"
    | "date" | "anyDate" | "year" | "select" | "checks" | "image" | "document";
  options?: readonly string[];
  isOptional?: boolean;
  /** Shown and required only when another answer has this value. "minor" means under 18. */
  showIf?: { name: string; value: string } | "minor";
  hint?: string;
  /** Share of a row on a wide screen. The default is a third. */
  width?: "quarter" | "half";
  /** More than one answer can be added. They are saved as one text, separated by commas. */
  isList?: boolean;
  /** For long texts. The default is 1000 letters. */
  maxLength?: number;
};

/** Largest document or photo in a registration. */
export const MAX_FILE_MEGABYTES = 3;

/** Most answers to one list question, and the longest text they can make together. */
export const MAX_LIST_ANSWERS = 3;
export const MAX_LIST_LENGTH = 500;

export type Section = { title: string; fields: Field[] };
export type Answers = Record<string, string | string[]>;

export const districts = [
  "Bajali", "Baksa", "Barpeta", "Biswanath", "Bongaigaon", "Cachar", "Charaideo", "Chirang",
  "Darrang", "Dhemaji", "Dhubri", "Dibrugarh", "Dima Hasao", "Goalpara", "Golaghat", "Hailakandi",
  "Hojai", "Jorhat", "Kamrup", "Kamrup Metropolitan", "Karbi Anglong", "Kokrajhar", "Lakhimpur",
  "Majuli", "Morigaon", "Nagaon", "Nalbari", "Sivasagar", "Sonitpur", "South Salmara-Mankachar",
  "Sribhumi", "Tamulpur", "Tinsukia", "Udalguri", "West Karbi Anglong",
] as const;

export const playingCategories = [
  "Recurve", "Compound", "Indian Round", "Para Recurve", "Para Compound", "Para Indian Round",
  "W1", "Visually Impaired 1", "Visually Impaired 2",
] as const;

const yesNo = ["Yes", "No"] as const;
const employment = ["Employed", "Self Employed", "Unemployed"] as const;
const employers = [
  "Central Govt.", "State Govt.", "Any other Govt. Department", "Private Coaching", "Own Academy", "Others",
] as const;

const fatherName: Field = { name: "fatherName", label: "Father's name", kind: "text" };
const dob: Field = { name: "dob", label: "Date of birth", kind: "date" };
const gender: Field = { name: "gender", label: "Gender", kind: "select", options: ["Male", "Female", "Other"] };
const phone: Field = { name: "phone", label: "Phone number", kind: "phone" };
const district: Field = { name: "district", label: "District association", kind: "select", options: districts };
const education: Field = { name: "education", label: "Educational qualification", kind: "text", width: "half", isList: true };
const profession: Field = { name: "profession", label: "Professional qualification", kind: "text", isOptional: true, width: "half", isList: true };
const resume: Field = { name: "resume", label: "Resume", kind: "document", isOptional: true };

const guardian: Field[] = [
  { name: "guardianName", label: "Parent or guardian's name", kind: "text", showIf: "minor" },
  { name: "guardianPhone", label: "Parent or guardian's phone", kind: "phone", showIf: "minor" },
  { name: "guardianEmail", label: "Parent or guardian's email", kind: "email", isOptional: true, showIf: "minor" },
];

const work: Field[] = [
  { name: "employment", label: "Employment status", kind: "select", options: employment },
  { name: "employer", label: "Employment details", kind: "select", options: employers, showIf: { name: "employment", value: "Employed" } },
  { name: "postingPlace", label: "Place of posting", kind: "text", showIf: { name: "employment", value: "Employed" } },
];

// The full Aadhaar number is never asked for. Four digits are enough to match the document.
const identity: Section = {
  title: "Identity proof",
  fields: [
    {
      name: "identityType",
      label: "Identity document",
      kind: "select",
      options: ["Masked Aadhaar card", "Passport", "Driving licence", "Voter ID card"],
    },
    { name: "identityLast4", label: "Last 4 characters of its number", kind: "digits4" },
    {
      name: "identityFront",
      label: "Front of the document",
      kind: "document",
      hint: "For Aadhaar, upload the masked copy that shows only the last 4 digits.",
    },
    { name: "identityBack", label: "Back of the document", kind: "document", isOptional: true },
  ],
};

const quarter = (field: Field): Field => ({ ...field, width: "quarter" });
const [identityType, identityLast4, identityFront, identityBack] = identity.fields;

const photo: Field = { name: "photo", label: "Passport size photo", kind: "image" };
const signature: Field = { name: "signature", label: "Signature", kind: "image" };
const photoAndSignature: Section = { title: "Photo and signature", fields: [photo, signature] };

export const registrationForms: Record<PublicRole, Section[]> = {
  archer: [
    {
      title: "Personal details",
      fields: [
        fatherName,
        { name: "motherName", label: "Mother's name", kind: "text" },
        dob,
        gender,
        phone,
        { name: "otherPhone", label: "Alternate or WhatsApp number", kind: "phone", isOptional: true },
        { name: "maritalStatus", label: "Marital status", kind: "select", options: ["Single", "Married"] },
        { name: "spouseName", label: "Spouse's name", kind: "text", showIf: { name: "maritalStatus", value: "Married" } },
        ...guardian,
      ],
    },
    {
      title: "Address",
      fields: [
        { name: "street", label: "House number and street", kind: "text" },
        { name: "landmark", label: "Landmark", kind: "text", isOptional: true },
        { name: "city", label: "City or village", kind: "text" },
        { name: "homeDistrict", label: "District", kind: "text" },
        { name: "state", label: "State", kind: "text" },
        { name: "pin", label: "PIN code", kind: "pin" },
        { name: "isPermanent", label: "Is this your permanent address?", kind: "select", options: yesNo },
        { name: "permanentAddress", label: "Permanent address", kind: "textarea", showIf: { name: "isPermanent", value: "No" } },
      ],
    },
    {
      title: "Study and work",
      fields: [
        { name: "isStudying", label: "Are you studying?", kind: "select", options: yesNo },
        { name: "school", label: "School or college, and its city", kind: "text", showIf: { name: "isStudying", value: "Yes" } },
        { name: "standard", label: "Class or course", kind: "text", showIf: { name: "isStudying", value: "Yes" } },
        { name: "isEmployed", label: "Are you employed?", kind: "select", options: yesNo },
        { name: "organisation", label: "Organisation", kind: "text", showIf: { name: "isEmployed", value: "Yes" } },
        { name: "designation", label: "Designation", kind: "text", showIf: { name: "isEmployed", value: "Yes" } },
        { name: "postingPlace", label: "Place of posting", kind: "text", showIf: { name: "isEmployed", value: "Yes" } },
        { name: "joiningDate", label: "Date of joining", kind: "date", showIf: { name: "isEmployed", value: "Yes" } },
      ],
    },
    {
      title: "Archery details",
      fields: [
        district,
        { name: "playingCategory", label: "Playing category", kind: "select", options: playingCategories },
        { name: "hasNsrsId", label: "Do you have an NSRS ID?", kind: "select", options: yesNo },
        { name: "nsrsId", label: "NSRS ID number", kind: "text", showIf: { name: "hasNsrsId", value: "Yes" } },
        { name: "hasAaiId", label: "Do you have an AAI ID?", kind: "select", options: yesNo },
        { name: "aaiId", label: "AAI ID number", kind: "text", showIf: { name: "hasAaiId", value: "Yes" } },
        { name: "trainingPlace", label: "Training place", kind: "text" },
        { name: "coachName", label: "Coach's name", kind: "text" },
        { name: "coachPhone", label: "Coach's phone", kind: "phone" },
        { name: "coachSince", label: "Training with this coach since", kind: "year" },
      ],
    },
    identity,
    {
      title: "Other documents",
      fields: [
        { name: "ageProofType", label: "Age proof", kind: "select", options: ["Birth certificate", "10th marksheet"] },
        { name: "ageProof", label: "Age proof document", kind: "document" },
        {
          name: "residenceProofType",
          label: "Residence proof",
          kind: "select",
          options: [
            "Masked Aadhaar card", "Passport", "Driving licence", "Ration card", "Registered rent agreement",
            "Electricity, water or telephone bill", "Bank passbook", "Other government document",
          ],
        },
        { name: "residenceProof", label: "Residence proof document", kind: "document" },
        { name: "hasPassport", label: "Do you have a passport?", kind: "select", options: yesNo },
        { name: "passport", label: "Passport first page", kind: "document", showIf: { name: "hasPassport", value: "Yes" } },
      ],
    },
    photoAndSignature,
  ],
  coach: [
    { title: "Personal details", fields: [dob, gender, phone, district, education, profession, ...guardian] },
    {
      title: "Coaching details",
      fields: [
        { name: "events", label: "Events you coach", kind: "checks", options: playingCategories },
        {
          name: "certificateType",
          label: "Certificate",
          kind: "select",
          options: ["NIS", "Certificate Course (6 weeks)", "Non-NIS"],
        },
        { name: "certificateYear", label: "Year of passing", kind: "year", isOptional: true },
        { name: "coachingSince", label: "Coaching since", kind: "year" },
        { name: "archerSince", label: "Started training as an archer in", kind: "year", isOptional: true },
        { name: "playerPerformance", label: "Best performance as a player", kind: "textarea", isOptional: true },
        { name: "coachPerformance", label: "Performance as a coach", kind: "textarea", isOptional: true },
        { name: "awards", label: "Awards and recognition", kind: "textarea", isOptional: true },
        ...work,
        resume,
      ],
    },
    identity,
    photoAndSignature,
  ],
  team_official: [
    {
      title: "Personal details",
      fields: [
        fatherName,
        district,
        quarter(gender),
        quarter(dob),
        quarter(phone),
        {
          name: "function",
          label: "Function",
          kind: "select",
          width: "quarter",
          options: ["Team Manager", "Physiotherapist", "Psychologist or Mental Trainer", "Masseur", "Others"],
        },
        quarter(identityType),
        quarter(identityLast4),
        education,
        profession,
        ...guardian,
        photo,
        identityFront,
        identityBack,
        signature,
      ],
    },
  ],
  technical_official: [
    { title: "Personal details", fields: [dob, gender, phone, district, education, profession, ...guardian] },
    {
      title: "Official details",
      fields: [
        {
          name: "level",
          label: "Level",
          kind: "select",
          options: [
            "International Judge", "International Judge Candidate", "Continental Judge",
            "National Technical Official", "State Technical Official", "District Technical Official",
          ],
        },
        { name: "passingDate", label: "Date of passing", kind: "date" },
        ...work,
        resume,
      ],
    },
    identity,
    photoAndSignature,
  ],
  escort_attendant: [
    {
      title: "Personal details",
      fields: [
        dob,
        gender,
        phone,
        district,
        { name: "archerMemberId", label: "Member ID of the archer you attend", kind: "text", hint: "For example AAA-00012. It is on the archer's ID card." },
        ...guardian,
      ],
    },
    identity,
    photoAndSignature,
  ],
  // No district: this is a post of the state association, so only its admins see and approve it.
  executive_member: [
    {
      title: "Personal details",
      fields: [
        fatherName,
        dob,
        gender,
        phone,
        {
          name: "post",
          label: "Post in the association",
          kind: "select",
          options: [
            "President", "Vice-President", "General Secretary", "Joint Secretary", "Assistant Secretary",
            "Treasurer", "Executive Member",
          ],
        },
        ...guardian,
      ],
    },
    identity,
    photoAndSignature,
  ],
  fan: [
    {
      title: "Personal details",
      fields: [
        fatherName,
        { name: "state", label: "State", kind: "text" },
        dob,
        phone,
        { name: "reason", label: "Reason to join", kind: "text", width: "quarter" },
        quarter(identityType),
        quarter(identityLast4),
        ...guardian,
        photo,
        identityFront,
        identityBack,
        signature,
      ],
    },
  ],
};

/** The question that sorts the people of a role, for lists and filters. */
const categoryNames = ["playingCategory", "events", "function", "level", "post"];

export function listCategories(role: PublicRole) {
  const field = listFields(role).find(({ name }) => categoryNames.includes(name));
  return field?.options ?? [];
}

/** What archers may change themselves, without a new approval. */
const ownEditableNames = ["playingCategory", "photo"];

export function listOwnEditableFields() {
  return listFields("archer").filter(({ name }) => ownEditableNames.includes(name));
}

export const isFile = (field: Field) => field.kind === "image" || field.kind === "document";

/** A birthday starts at midnight in India, wherever the computer is. */
export function isMinor(dateOfBirth: unknown, today = new Date()) {
  if (typeof dateOfBirth !== "string" || !dateOfBirth) return false;
  const birthday18 = new Date(dateOfBirth);
  birthday18.setUTCFullYear(birthday18.getUTCFullYear() + 18);
  return birthday18 > new Date(readDay(today.getTime()));
}

export function isShown(field: Field, answers: Record<string, unknown>) {
  if (!field.showIf) return true;
  if (field.showIf === "minor") return isMinor(answers.dob);
  return answers[field.showIf.name] === field.showIf.value;
}

export function listFields(role: PublicRole) {
  return registrationForms[role].flatMap((section) => section.fields);
}
