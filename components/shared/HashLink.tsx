"use client";

import Link, { type LinkProps } from "next/link";
import type { AnchorHTMLAttributes, MouseEvent } from "react";
import { handleSamePageHashClick } from "@/lib/scroll-to-hash";

type HashLinkProps = LinkProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkProps> & {
    href: string;
    delayMs?: number;
  };

/**
 * Drop-in `<Link>` for cross-page `#hash` targets: disables Next's jarring
 * initial scroll on route change and smoothly scrolls on same-page clicks.
 */
export function HashLink({
  href,
  delayMs,
  onClick,
  scroll,
  ...props
}: HashLinkProps) {
  const hasHash = href.includes("#");

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented) return;
    handleSamePageHashClick(event, href, { delayMs });
  };

  return (
    <Link
      href={href}
      scroll={hasHash ? false : scroll}
      onClick={handleClick}
      {...props}
    />
  );
}
