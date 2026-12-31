/** What an admin reads about each kind of problem. The exact technical reason is stored next to it. */
type ProblemText = { title: string; meaning: string; action: string; isUrgent?: boolean };

const TELL_DEVELOPER = "If it keeps happening, send the exact reason below to the person who looks after the website.";

export const problemTexts = {
  "request-failed": {
    title: "A page or button did not work",
    meaning: "Someone saw \"Something went wrong\". Nothing they sent was saved unless the list shows it.",
    action: `One or two are usually a short break in the connection. ${TELL_DEVELOPER}`,
  },
  "payment-request": {
    title: "A member could not start or confirm a payment",
    meaning: "The website or Razorpay did not answer. No money is lost: every open payment is checked again at night.",
    action: "Look at the Razorpay line at the top of this page. If it is red, the exact reason is there.",
    isUrgent: true,
  },
  "payment-lost": {
    title: "Money arrived, but it fits no membership",
    meaning: "Someone paid and got nothing for it, for example because their registration was deleted meanwhile.",
    action: "Search for the payment number below in the Razorpay dashboard, then refund it or contact the person.",
    isUrgent: true,
  },
  "payment-check": {
    title: "A payment could not be checked with Razorpay",
    meaning: "The nightly check did not get an answer about this payment. It asks again every night while this line is "
      + "open, and closes it when Razorpay answers or the payment is settled.",
    action: "If it is still here after two nights, search for the number below in the Razorpay dashboard. Mark it as "
      + "solved only when the money is clear: the website may not ask about it again.",
  },
  "refund-failed": {
    title: "A fee could not be sent back",
    meaning: "The person was rejected or deleted before the approval, and still waits for the money. The website tries "
      + "again every night.",
    action: "Most often the Razorpay account has too little balance. Add money there, or refund the payment below by "
      + "hand in the Razorpay dashboard. A payment older than 6 months must be returned by bank transfer. Then press "
      + "\"Returned by bank transfer\". \"Mark as solved\" alone does not stop the nightly tries.",
    isUrgent: true,
  },
  "payment-message": {
    title: "A message from Razorpay was refused",
    meaning: "Its signature was wrong. Either the webhook secret differs from the one at Razorpay, or it was not Razorpay.",
    action: "If members say that their payment is not shown, the webhook secret must be entered again.",
    isUrgent: true,
  },
  "payment-window": {
    title: "The payment window did not open for a member",
    meaning: "Their browser could not load Razorpay. No money was taken.",
    action: "Ask the member to open the site in Chrome or Safari, not inside another app, and to try again.",
  },
  "publish-failed": {
    title: "The public pages could not be updated",
    meaning: "The change is saved, but visitors still see the old text or list.",
    action: "Press Publish everything again at the top of this page. It is also repaired every night by itself.",
  },
  "email-failed": {
    title: "An email could not be sent",
    meaning: "A member did not get a link for a new password, or was not told about a decision. The rest was saved.",
    action: "Copy the registration number below into the search of the Members tab to see who it is. Then tell them by "
      + `phone, or reset their password there. ${TELL_DEVELOPER}`,
  },
  "files-left": {
    title: "Files are left in the storage",
    meaning: "Files that are no longer needed could not be deleted. They may be documents of a deleted member.",
    action: "Send the exact reason below to the person who looks after the website. They can delete the files by hand.",
  },
  "nightly-failed": {
    title: "A part of the nightly job failed",
    meaning: "The nightly job repairs public pages and checks payments. The other parts still ran.",
    action: TELL_DEVELOPER,
  },
  "activity-missing": {
    title: "A line in the activity list is missing",
    meaning: "The work itself was saved. Only the note about who did it was not.",
    action: TELL_DEVELOPER,
  },
  "browser-error": {
    title: "The account page had an error in someone's browser",
    meaning: "A part of the page may not have reacted. Often an old browser or an old open page is the reason.",
    action: `Ask people to refresh the page. ${TELL_DEVELOPER}`,
  },
} satisfies Record<string, ProblemText>;

export type ProblemKind = keyof typeof problemTexts;

/** Listed first. */
export const urgentKinds = Object.entries<ProblemText>(problemTexts)
  .filter(([, { isUrgent }]) => isUrgent)
  .map(([kind]) => kind);

/** An older row may have a kind that no longer exists. */
export const readProblemText = (kind: string): ProblemText => {
  return problemTexts[kind as ProblemKind] ?? problemTexts["request-failed"];
};

/** The kinds a browser may report. */
export const browserProblems = ["browser-error", "payment-window"] as const;

export type Problem = {
  id: string;
  kind: string;
  detail: string;
  count: number;
  firstAt: string;
  lastAt: string;
  solvedAt: string | null;
  /** Empty if the website closed it by itself. */
  solvedBy: string | null;
};

export type HealthCheck = {
  name: string;
  /** "waiting" is something that has not happened yet, and need not have. */
  state: "good" | "bad" | "off" | "waiting";
  text: string;
  /** The exact reason, if it is bad. */
  detail?: string;
};

export type StoppedPayment = { id: string; memberId: string; amount: number; openedAt: string; reason: string | null };
export type HealthNumber = { label: string; value: string };
export type Health = {
  checks: HealthCheck[];
  /** These four are null if they could not be read. The checks then say why. */
  numbers: HealthNumber[] | null;
  problems: Problem[] | null;
  /** All open ones. The list above ends after 100. */
  openProblems: number | null;
  stoppedPayments: StoppedPayment[] | null;
};
