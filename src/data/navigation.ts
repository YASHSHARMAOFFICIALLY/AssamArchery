import type { NavItem, NavLink } from "@/lib/types";

export const mainNav: NavItem[] = [
  {
    label: "About Us",
    children: [
      { label: "About Us", href: "/about" },
      { label: "History", href: "/history" },
    ],
  },
  {
    label: "Organization",
    children: [
      { label: "Office Bearers", href: "/office-bearers" },
      { label: "Executive Committee", href: "/executive-committee" },
      { label: "Committees", href: "/committees" },
      { label: "Office Staff", href: "/office-staff" },
      { label: "District Associations", href: "/district-associations" },
      { label: "Coaches", href: "/coaches" },
      { label: "Technical Officials", href: "/technical-officials" },
    ],
  },
  { label: "Achievements", href: "/achievements" },
  { label: "Calendar", href: "/calendar" },
  {
    label: "Events",
    children: [
      { label: "Results", href: "/results" },
      { label: "Records", href: "/records" },
    ],
  },
  { label: "Rules", href: "/rules" },
  { label: "Government Compliance", href: "/government-compliance" },
  { label: "Registered Archers", href: "/registered-archers" },
];

/** Pages filled by what admins publish. The titles are also document categories. */
export const publishedPages: Record<string, string> = {
  history: "History",
  "registered-archers": "Registered Archers",
  "district-associations": "District Associations",
  coaches: "Coaches",
  "technical-officials": "Technical Officials",
  results: "Results",
  records: "Records",
  rules: "Rules",
  "government-compliance": "Government Compliance",
  "press-release": "Press Release",
  "right-to-information": "Right to Information",
  "annual-accounts": "Annual Accounts",
  safeguarding: "Safeguarding",
  "sanction-orders": "Sanction Orders",
  committees: "Committees",
  "office-staff": "Office Staff",
};

/** Listed on the Government Compliance page. */
export const complianceLinks: NavLink[] = [
  { label: "Right to Information", href: "/right-to-information" },
  { label: "Annual Accounts", href: "/annual-accounts" },
  { label: "Safeguarding", href: "/safeguarding" },
  { label: "Sanction Orders", href: "/sanction-orders" },
];

export const quickLinks: NavLink[] = [
  { label: "Registered Archers", href: "/registered-archers" },
  { label: "Competition Calendar", href: "/calendar" },
  { label: "Assam Rankings", href: "/rankings" },
  { label: "Photo Gallery", href: "/gallery" },
  { label: "Press Release", href: "/press-release" },
  { label: "District Associations", href: "/district-associations" },
  { label: "Government Compliance", href: "/government-compliance" },
  { label: "Become a Member", href: "/register" },
];

export const footerLinks: NavLink[] = [
  { label: "About Us", href: "/about" },
  { label: "History", href: "/history" },
  { label: "Achievements", href: "/achievements" },
  { label: "Calendar", href: "/calendar" },
  { label: "Rules", href: "/rules" },
  { label: "Contact Us", href: "/contact" },
];

export const legalLinks: NavLink[] = [
  { label: "Privacy Policy", href: "/privacy-policy" },
  { label: "Terms & Conditions", href: "/terms" },
  { label: "Fees", href: "/fees" },
  { label: "Refund Policy", href: "/refund-policy" },
];

export const mediaLinks: NavLink[] = [
  { label: "Press Release", href: "/press-release" },
  { label: "Gallery", href: "/gallery" },
];
