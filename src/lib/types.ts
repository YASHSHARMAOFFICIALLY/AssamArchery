export type NavLink = {
  label: string;
  href: string;
};

export type NavItem = {
  label: string;
  href?: string;
  children?: NavLink[];
};

export type TickerItem = {
  text: string;
  isNew?: boolean;
};

export type HeroSlide = {
  image?: string;
  alt?: string;
  headline: string;
  href?: string;
};

export type NewsItem = {
  title: string;
  image: string;
  href: string;
};

export type EventItem = {
  title: string;
  image?: string;
  level: string;
  location: string;
  startDate: string;
  endDate?: string;
  isOver?: boolean;
  href: string;
};

export type DocumentItem = {
  title: string;
  category: string;
  file: string;
  date?: string;
};

export type GalleryImage = {
  image: string;
  alt: string;
};

export type Award = {
  name: string;
  description: string;
  image: string;
  href: string;
};

export type Sponsor = {
  name: string;
  logo: string;
};

export type Season = "Outdoor" | "Indoor";
export type Division = "Recurve" | "Compound" | "Indian Round";
export type Gender = "Men" | "Women";

export type RankingEntry = {
  rank: number;
  /** Places gained (positive) or lost (negative) since the last list. */
  movement: number;
  name: string;
  association: string;
  points: number;
  season: Season;
  division: Division;
  gender: Gender;
  results: { event: string; points: number }[];
};

export type CommitteeGroup = {
  post: string;
  members: { name: string; role?: string; image?: string }[];
};
