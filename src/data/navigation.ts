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
};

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
];

export const mediaLinks: NavLink[] = [
  { label: "Press Release", href: "/press-release" },
  { label: "Gallery", href: "/gallery" },
];
