import type { LocalizationResource } from "@clerk/shared/types";

export type AuthVariant = "sign-in" | "sign-up";

const SIGN_IN = {
  title: "Welcome back to John's network",
  subtitle:
    "React to projects, join the conversation and ask JCM AI about John.",
};
const SIGN_UP = {
  title: "Join John's network",
  subtitle:
    "A free account lets you react to projects, comment and ask JCM AI about John.",
};

/**
 * Clerk's first-step title is the auth page's big headline (and its h1),
 * styled in lib/clerk-appearance.ts. Later steps keep Clerk's own wording.
 */
export const authLocalization: LocalizationResource = {
  signIn: {
    start: {
      title: SIGN_IN.title,
      titleCombined: SIGN_IN.title,
      subtitle: SIGN_IN.subtitle,
      subtitleCombined: SIGN_IN.subtitle,
    },
  },
  signUp: {
    start: {
      title: SIGN_UP.title,
      titleCombined: SIGN_UP.title,
      subtitle: SIGN_UP.subtitle,
      subtitleCombined: SIGN_UP.subtitle,
    },
  },
};
