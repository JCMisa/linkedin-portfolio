import Link from "next/link";
import { Logo } from "@/components/shared/Logo";

/**
 * The header of the root 404 page: just the way home. A root boundary can't
 * import the navbar, whose code would then be added to every page's download.
 * Server-only, so this adds no JavaScript itself.
 */
export function PlainHeader() {
  return (
    <header className="fixed top-0 z-50 flex h-13.25 w-full items-center border-b bg-card px-4 md:px-6">
      <Link
        href="/"
        aria-label="JCM Portfolio home"
        className="shrink-0 rounded-sm"
      >
        <Logo />
      </Link>
    </header>
  );
}
