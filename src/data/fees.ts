import { yearlyFees } from "@/lib/fees";
import { publicRoles, roleLabels } from "@/lib/roles";
import type { LegalSection } from "@/lib/types";

/** Shown on /fees. Razorpay asks for a page with prices before it allows real payments. */
export const fees: LegalSection[] = [
  {
    title: "Yearly fee",
    points: publicRoles.map((role) => `${roleLabels[role]}: ₹${yearlyFees[role]}`),
  },
  {
    title: "How it works",
    points: [
      "Fill in the registration form, then pay the yearly fee online by UPI, card, net banking or wallet.",
      "The association checks your registration after the payment. Your ID card opens once it is approved.",
      "If something needs correction, your fee stays valid while you correct the form and send it again.",
      "If your registration is not accepted, the full fee is returned.",
      "Until online payment opens on this website, you can register without paying.",
      "You can register and pay on any day. Every membership ends on 31 December of the year you pay for.",
      "The fee is the same all year. If you are approved on 30 December, your membership ends the next day.",
      "If you pay in one year and are approved in the next, the fee counts for the year of the approval.",
      "From 1 November, members who have paid for this year can pay for the next year.",
      "Each role has its own registration and its own fee.",
    ],
  },
];

/** Shown on /refund-policy. Razorpay asks for this page too. */
export const refunds: LegalSection[] = [
  {
    title: "When the fee is returned",
    points: [
      "If the association does not accept your registration, the full fee is returned. You do not need to ask for it.",
      "If your registration is only sent back for correction, the fee stays valid and is not returned.",
      "If you paid twice for the same year, or a wrong amount was taken, the extra money is returned.",
      "If the bank took the money but the payment failed, the bank or Razorpay returns it.",
      "In all other cases the yearly fee is not returned once you are approved, because the membership starts at once.",
    ],
  },
  {
    title: "How to ask",
    points: [
      "Write to the association from the email address of your account within 30 days. Give your name, your member ID if you have one, and the payment ID.",
      "The money goes back to the account or card it came from, usually within 5 to 7 working days after the refund is approved.",
      "When a yearly fee is returned completely, the year it paid for ends.",
    ],
  },
];
