import type { ComponentProps } from "react";
import type { ClerkProvider, SignIn } from "@clerk/nextjs";
import { shadcn } from "@clerk/ui/themes";

/**
 * Every Clerk widget (forms, account menu, profile modal). Values point at the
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

/** <SignIn> and <SignUp>: a flat site card with the site's pill buttons. */
export const authAppearance: ComponentProps<typeof SignIn>["appearance"] = {
  options: {
    logoPlacement: "none",
    socialButtonsPlacement: "top",
    socialButtonsVariant: "blockButton",
  },
  elements: {
    rootBox: "w-full max-w-100",
    cardBox: "w-full rounded-lg border-0 shadow-none",
    card: "rounded-lg border-0 bg-card px-5 shadow-none sm:px-8",
    headerTitle: "text-2xl font-semibold",
    socialButtons: "grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-2",
    socialButtonsBlockButton:
      "h-10 rounded-full border border-input bg-transparent shadow-none hover:bg-accent",
    socialButtonsBlockButtonText: "font-semibold text-muted-foreground",
    // The same visible outline as the site's own inputs
    formFieldInput: "h-10 border border-input",
    formButtonPrimary:
      "h-10 rounded-full text-sm font-semibold shadow-none hover:bg-primary-hover",
    footer: "bg-card bg-none",
    footerActionLink:
      "font-semibold text-primary hover:text-primary-hover hover:underline",
  },
};
