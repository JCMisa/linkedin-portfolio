import type { ComponentProps } from "react";
import type { ClerkProvider, SignIn } from "@clerk/nextjs";
import { shadcn } from "@clerk/ui/themes";

/**
 * Every Clerk widget (forms and the profile modal). Values point at the
 * tokens in app/globals.css, so dark mode and the accent follow by themselves.
 */
export const clerkAppearance: ComponentProps<
  typeof ClerkProvider
>["appearance"] = {
  theme: shadcn,
  // Puts Clerk's CSS below Tailwind's utilities (layer order in globals.css),
  // so the classes in `elements` win
  cssLayerName: "clerk",
  variables: {
    // The theme uses --input, which here is a border color, not a fill
    colorInput: "var(--card)",
    colorSuccess: "var(--success)",
    colorWarning: "var(--warning)",
    fontFamily: "inherit",
    fontFamilyButtons: "inherit",
    borderRadius: "var(--radius)",
  },
};

/**
 * <SignIn> and <SignUp>: no card, the form sits on the page like LinkedIn's,
 * with the site's pill buttons.
 */
export const authAppearance: ComponentProps<typeof SignIn>["appearance"] = {
  options: {
    logoPlacement: "none",
    socialButtonsPlacement: "top",
    socialButtonsVariant: "blockButton",
    elevation: "flush",
  },
  elements: {
    rootBox: "w-full",
    cardBox: "w-full max-w-none rounded-none border-0 shadow-none",
    card: "gap-6 rounded-none border-0 bg-transparent p-0 shadow-none",
    // LinkedIn's big, light headline (the words: features/auth/constants.ts)
    header: "items-start gap-3 text-left",
    headerTitle:
      "text-4xl leading-tight font-light text-balance text-foreground sm:text-5xl",
    headerSubtitle: "mt-2 text-base text-muted-foreground",
    socialButtons: "grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-2",
    socialButtonsBlockButton:
      "group h-10 rounded-full border border-input bg-transparent text-muted-foreground shadow-none hover:bg-accent! hover:text-foreground!",
    socialButtonsBlockButtonText:
      "font-semibold text-muted-foreground group-hover:text-foreground!",
    // The same visible outline as the site's own inputs
    formFieldInput: "h-10 border border-input",
    formButtonPrimary:
      "h-10 rounded-full text-sm font-semibold shadow-none hover:bg-primary-hover",
    footer: "bg-transparent bg-none",
    footerAction: "justify-start px-0",
    footerActionText: "text-base text-foreground",
    footerActionLink:
      "text-base font-semibold text-primary hover:text-primary-hover hover:underline",
  },
};
