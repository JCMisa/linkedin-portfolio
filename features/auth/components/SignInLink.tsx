"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ComponentProps } from "react";
import { signInHref } from "@/lib/sign-in-href";

type Props = Omit<ComponentProps<typeof Link>, "href">;

/**
 * A "Sign in" link that brings the visitor back to the current page. Extra
 * props go to the link, so it works inside `asChild` triggers.
 */
export function SignInLink(props: Props) {
  // usePathname() is request data, so it needs a boundary
  return (
    <Suspense fallback={<Link {...props} href="/sign-in" />}>
      <CurrentPageSignInLink {...props} />
    </Suspense>
  );
}

function CurrentPageSignInLink(props: Props) {
  return <Link {...props} href={signInHref(usePathname())} />;
}
