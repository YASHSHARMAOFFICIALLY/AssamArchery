type ClassValue = string | false | null | undefined;

export function cn(...classes: ClassValue[]) {
  return classes.filter(Boolean).join(" ");
}

const dateFormat = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});

/** "2027-02-14" becomes "14 Feb 2027". */
export function formatDate(isoDate: string) {
  return dateFormat.format(new Date(isoDate));
}
