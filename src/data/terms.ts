import { site } from "@/data/site";

/** Shown before every registration form. The association should check this wording. */
export const terms = [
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
      "My name, role, district and member ID may appear in the public lists and tournament results on this website, unless I am under 18.",
      "If I am under 18, my parent or guardian is filling in this form and agrees.",
      "The full Aadhaar number is not needed. Upload the masked copy that shows only the last 4 digits.",
    ],
  },
  {
    title: "Key information",
    points: [
      "The association or your district association checks every registration. You can log in once it is approved.",
      "If something needs correction, the reason is shown when you log in, and you can register again.",
      "Approved members get a member ID and an ID card.",
    ],
  },
];
