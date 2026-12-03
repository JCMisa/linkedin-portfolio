import Link from "next/link";
import { Logo } from "@/components/shared/Logo";

/**
 * Shared frame for /sign-in and /sign-up: panel and form side by side from
 * lg, the form with a short note under it below that. Clerk's card renders
 * the page's h1, so nothing here uses one.
 */
export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <main
      id="main-content"
      // pt clears the fixed navbar (h-13.25)
      className="flex min-h-dvh flex-col justify-center px-4 pt-19 pb-8"
    >
      <div className="mx-auto grid w-full max-w-5xl items-center justify-items-center gap-6 lg:grid-cols-2 lg:gap-12">
        {/* First in the DOM so the h1 leads; the panel moves left from lg */}
        <div className="flex w-full justify-center">{children}</div>

        <div className="hidden w-full space-y-4 lg:order-first lg:block">
          <Logo className="size-14" />
          <h2 className="text-3xl font-semibold text-balance">
            John Carlo Misa&apos;s portfolio
          </h2>
          <p className="max-w-md text-lg text-muted-foreground">
            Projects, experience and certificates, with room for your reactions
            and comments.
          </p>
        </div>

        <div className="flex max-w-100 flex-col items-center gap-2 text-center text-sm text-muted-foreground lg:hidden">
          <Logo className="size-8" />
          <p>John Carlo Misa&apos;s portfolio of projects and experience.</p>
          <Link
            href="/privacy"
            className="font-semibold text-primary hover:underline"
          >
            Privacy policy
          </Link>
        </div>
      </div>
    </main>
  );
}
