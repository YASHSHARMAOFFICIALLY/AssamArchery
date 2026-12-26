import { site } from "@/data/site";
import type { LegalSection } from "@/lib/types";

/** Shown on /privacy-policy. A draft: the association must approve this wording. */
export const privacy: LegalSection[] = [
  {
    title: "What is collected",
    points: [
      "Your name, email address, and the answers in the form of your role, such as date of birth, gender, phone number, address, training details and, for archers, NSRS ID and AAI ID.",
      "The files you upload: photo, signature, identity document and, for some roles, proof of age, proof of residence or certificates.",
      "The last 4 characters of your identity document. The full Aadhaar number is not needed. Please upload a masked copy.",
      "Your tournament entries, results and travel details sent by your district.",
      "Your password is stored only in a scrambled form that nobody can read.",
      "To stop abuse, login attempts are counted for about 15 minutes. The service that runs the website also keeps technical records of visits for a short time.",
    ],
  },
  {
    title: "Why it is collected",
    points: [
      "To check who you are and decide about your registration.",
      "To make your member ID and ID card, and to contact you about your membership.",
      "To enter you in tournaments and publish results.",
      "To take the yearly fee and give you a receipt.",
      "Your details are not sold and not used for advertising.",
    ],
  },
  {
    title: "Who can see it",
    points: [
      "You, after you log in.",
      "The association's admins, and the officers of your own district association.",
      "Everyone: the name, member ID, district, gender and category or level of approved archers, coaches and technical officials, and tournament results. Names of people under 18 are not published.",
      "The archer an escort is responsible for is named on the escort's ID card.",
      "Razorpay, when you pay the yearly fee online: your name, email address, phone number, role and member ID. You enter card or bank details only at Razorpay. The association never sees them.",
      "Cloudflare and Neon, the companies whose services run the website, store the data for the association.",
    ],
  },
  {
    title: "Where it is stored",
    points: [
      "The database is in Singapore. Uploaded files are stored by Cloudflare in the Asia-Pacific region. This is outside India.",
      "All data travels encrypted. Uploaded documents are private and open only for the people named above.",
    ],
  },
  {
    title: "How long it is kept",
    points: [
      "Your registration and files are kept until the association deletes them. They are not deleted automatically.",
      "When a registration is deleted, its answers and files are removed at once from the website. A backup copy of the database can still hold the answers until a newer copy replaces it. Backups are used only to repair the website.",
      "Records of payments are kept after a deletion, without the name, because accounts must stay complete.",
      "A list of what admins and officers did is kept to answer later questions. After a deletion it no longer shows the name.",
    ],
  },
  {
    title: "Your choices",
    points: [
      `To see, correct or delete your details, or to withdraw your consent, write to ${site.email} from the email address of your account.`,
      "If your registration is deleted, your membership and ID card end.",
      "A parent or guardian can do this for anyone under 18.",
    ],
  },
  {
    title: "Cookies",
    points: ["One cookie keeps you logged in for up to 7 days. There are no advertising or tracking cookies. When you open the payment window, Razorpay may set its own cookies."],
  },
];
