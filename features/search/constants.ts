/** Zod-free search types and the static page list (safe in client code). */

export type SearchKind =
  "page" | "project" | "experience" | "certificate" | "skill";

export type SearchItem = {
  kind: SearchKind;
  /** Unique within its kind. */
  id: string;
  title: string;
  /** One muted line under the title. */
  subtitle?: string;
  href: string;
  /** Extra words that match but aren't shown (tech stack, descriptions). */
  keywords?: string[];
};

/** Pages are always searchable, even before the content index loads. */
export const SEARCH_PAGES: SearchItem[] = [
  {
    kind: "page",
    id: "home",
    title: "Home",
    subtitle: "Projects feed",
    href: "/",
    keywords: ["feed", "posts"],
  },
  {
    kind: "page",
    id: "projects",
    title: "Projects",
    subtitle: "All projects",
    href: "/projects",
    keywords: ["portfolio", "work"],
  },
  {
    kind: "page",
    id: "experiences",
    title: "Experience",
    subtitle: "Work timeline",
    href: "/experiences",
    keywords: ["jobs", "career", "work"],
  },
  {
    kind: "page",
    id: "certificates",
    title: "Certificates",
    subtitle: "Certifications and courses",
    href: "/certificates",
    keywords: ["certifications", "courses"],
  },
  {
    kind: "page",
    id: "profile",
    title: "About me",
    subtitle: "Profile",
    href: "/profile",
    keywords: ["profile", "bio", "resume"],
  },
  {
    kind: "page",
    id: "skills",
    title: "Skills",
    subtitle: "Profile section",
    href: "/profile#skills",
    keywords: ["stack", "tools", "technologies"],
  },
  {
    kind: "page",
    id: "contact",
    title: "Contact me",
    subtitle: "Send a message",
    href: "/contact",
    keywords: ["email", "hire", "message"],
  },
  {
    kind: "page",
    id: "assistant",
    title: "Voice assistant",
    subtitle: "Talk to JCM",
    href: "/contact/assistant",
    keywords: ["call", "voice", "vapi"],
  },
  {
    kind: "page",
    id: "privacy",
    title: "Privacy",
    subtitle: "How your data is used",
    href: "/privacy",
    keywords: ["data", "delete account"],
  },
];
