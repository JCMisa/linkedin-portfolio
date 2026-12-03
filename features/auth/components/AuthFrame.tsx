import Link from "next/link";
import { cacheLife } from "next/cache";
import { Button } from "@/components/ui/button";
import ModeToggle from "@/components/layout/ModeToggle";
import { Wordmark } from "@/components/shared/Logo";
import type { AuthVariant } from "../constants";
import { AuthIllustration } from "./AuthIllustration";
import { AuthSwitchLink } from "./AuthSwitchLink";

const COPY: Record<AuthVariant, { headline: string; text: string }> = {
  "sign-in": {
    headline: "Welcome back to John's network",
    text: "React to projects, join the conversation and ask JCM AI about John.",
  },
  "sign-up": {
    headline: "Join John's network",
    text: "A free account lets you react to projects, comment and ask JCM AI about John.",
  },
};

/**
 * The whole auth page, LinkedIn's sign-in page in shape: its own header (no
 * main navbar or chatbot), a big line of text over the form on the left, an
 * illustration on the right, and a slim footer.
 *
 * Clerk's card title is the page's h1. On the first step it is visually
 * hidden (app/globals.css) because the line above the form says the same.
 */
export function AuthFrame({
  variant,
  children,
}: {
  variant: AuthVariant;
  children: React.ReactNode;
}) {
  const { headline, text } = COPY[variant];

  return (
    <div className="flex min-h-dvh flex-col bg-card">
      <header className="w-full">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 md:px-6">
          <Link
            href="/"
            aria-label="John Carlo Misa's portfolio home"
            className="rounded-sm"
          >
            <Wordmark />
          </Link>
          <nav
            aria-label="Account"
            className="flex items-center gap-1 sm:gap-2"
          >
            <ModeToggle />
            <Button
              variant="outline"
              size="sm"
              asChild
              className="hidden min-[360px]:inline-flex"
            >
              <AuthSwitchLink
                to="sign-up"
                aria-current={variant === "sign-up" ? "page" : undefined}
              >
                Join now
              </AuthSwitchLink>
            </Button>
            <Button size="sm" asChild>
              <AuthSwitchLink
                to="sign-in"
                aria-current={variant === "sign-in" ? "page" : undefined}
              >
                Sign in
              </AuthSwitchLink>
            </Button>
          </nav>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto grid w-full max-w-6xl flex-1 content-center items-center gap-10 px-4 py-8 md:px-6 lg:grid-cols-2 lg:gap-16"
      >
        <div className="flex w-full max-w-100 flex-col gap-6 justify-self-center lg:justify-self-start">
          <div className="space-y-3">
            <p className="text-4xl leading-tight font-light text-balance sm:text-5xl">
              {headline}
            </p>
            <p className="text-muted-foreground">{text}</p>
          </div>
          {children}
        </div>

        <div className="aspect-square w-full max-w-72 justify-self-center rounded-full bg-(--illo-backdrop) lg:max-w-130">
          <AuthIllustration className="size-full" />
        </div>
      </main>

      <AuthFooter />
    </div>
  );
}

async function AuthFooter() {
  // Cached: the year is the only value that changes (static shell stays)
  "use cache";
  cacheLife("days");

  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-4 text-xs text-muted-foreground md:px-6">
        <span className="flex items-center gap-1.5 font-semibold text-foreground">
          <Wordmark className="text-sm" />© {new Date().getFullYear()}
        </span>
        <Link href="/" className="hover:text-primary hover:underline">
          Back to the portfolio
        </Link>
        <Link href="/privacy" className="hover:text-primary hover:underline">
          Privacy policy
        </Link>
        <a
          href="https://storyset.com/"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-primary hover:underline"
        >
          Illustration by Storyset
        </a>
      </div>
    </footer>
  );
}
