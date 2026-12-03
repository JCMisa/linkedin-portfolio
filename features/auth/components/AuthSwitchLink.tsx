"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, type ComponentProps } from "react";
import { withReturn } from "@/lib/sign-in-href";
import type { AuthVariant } from "../constants";

type Props = Omit<ComponentProps<typeof Link>, "href"> & { to: AuthVariant };

/** "Join now" / "Sign in" in the auth header: keeps `redirect_url`. */
export function AuthSwitchLink(props: Props) {
  const { to, ...rest } = props;
  return (
    <Suspense fallback={<Link {...rest} href={`/${to}`} />}>
      <ReturningLink {...props} />
    </Suspense>
  );
}

function ReturningLink({ to, ...props }: Props) {
  const returnTo = useSearchParams().get("redirect_url");
  return <Link {...props} href={withReturn(`/${to}`, returnTo)} />;
}
