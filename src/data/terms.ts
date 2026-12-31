import { site } from "@/data/site";
import type { LegalSection } from "@/lib/types";

/** Shown before every registration form and on /terms. The association should check this wording. */
export const terms: LegalSection[] = [
  {
    title: "Who may register",
    points: [
      "Archers, coaches, team officials, technical officials, escorts and fans of archery in Assam may register, and executive members of the association.",
      "A parent or guardian must fill in the form for anyone under 18.",
      "Each person may have one account and one registration for each role. To add a role, log in and choose it there.",
      "Never register as someone else, and do not share your password.",
    ],
  },
  {
    title: "Documents to have ready",
    points: [
      "A passport size photo and a photo of your signature.",
      "An identity document, such as a masked Aadhaar card.",
      "For archers: the NSRS ID and AAI ID, if you have them.",
      "Proof of age and residence, and certificates, when the form of your role asks for them.",
    ],
  },
  {
    title: "Declaration from the applicant before filling in the form",
    points: [
      `I have read these instructions, and I apply to the ${site.name} for registration.`,
      "I agree to follow its rules and regulations.",
      "The details and documents I give are true, correct and complete. False information may lead to refusal, suspension or removal.",
      "I will tell the association when my details change.",
      "I will give further information or documents if the association asks for them.",
    ],
  },
  {
    title: "How your details are used",
    points: [
      "The association may store and use my details and documents to check my registration and run my membership.",
      "My name, role, district, member ID, gender and category or level may appear in the public lists and tournament results on this website, unless I am under 18.",
      "If I am under 18, my parent or guardian is filling in this form and agrees.",
      "The full Aadhaar number is not needed. Upload the masked copy that shows only the last 4 digits.",
    ],
  },
  {
    title: "Key information",
    points: [
      "The association or your district association checks every registration, after the yearly fee is paid online or, while online payment is not open, right away.",
      "If something needs correction, the reason is shown when you log in, and you can register again.",
      "Approved members get a member ID and an ID card.",
      "The association may refuse, suspend or end a registration that breaks its rules.",
    ],
  },
  {
    title: "Yearly fee",
    points: [
      "Each role has a yearly fee, which is on the page Fees. You pay it after sending the form, before the association checks it.",
      "The ID card opens once you are approved, and is valid up to 31 December of that year.",
      "If your registration is not accepted, the full fee is returned. The page Refund Policy says more.",
    ],
  },
  {
    title: "Use of this website",
    points: [
      "Use the website only for its purpose. Do not try to open other people's details or disturb the service.",
      "The website may sometimes be unavailable, and published lists and results may be corrected later.",
      "As far as the law allows, the association is not responsible for loss caused by a fault of the website or by false information from a member.",
    ],
  },
  {
    title: "Changes and law",
    points: [
      "The association may change these terms. The current terms are always on this website.",
      "The laws of India apply to these terms.",
    ],
  },
];
