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
      "Registration itself is free. You pay only after the association has approved you.",
      "Log in and pay online by UPI, card, net banking or wallet. Your ID card then opens.",
      "You can register and pay on any day. Every membership ends on 31 December of the year you pay for.",
      "The fee is the same all year. If you pay on 30 December, your membership ends the next day.",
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
      "If you paid twice for the same year, or a wrong amount was taken, the extra money is returned.",
      "If the bank took the money but the payment failed, the bank or Razorpay returns it.",
      "In all other cases the yearly fee is not returned, because the membership starts at once.",
    ],
  },
  {
    title: "How to ask",
    points: [
      "Write to the association from the email address of your account within 30 days. Give your member ID and payment ID.",
      "The money goes back to the account or card it came from, usually within 5 to 7 working days after the refund is approved.",
      "When a yearly fee is returned completely, the year it paid for ends.",
    ],
  },
];
