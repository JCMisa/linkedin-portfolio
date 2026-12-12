/**
 * Utilities for smooth hash-anchor navigation across routes and inside the same
 * page, honoring the user's `prefers-reduced-motion` OS preference.
 */

export function prefersReducedMotion(): boolean {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function getScrollBehavior(): ScrollBehavior {
  return prefersReducedMotion() ? "auto" : "smooth";
}

/** Scrolls smoothly (or jumps with reduced motion) to an element by DOM id. */
export function scrollToElementById(id: string): boolean {
  if (typeof document === "undefined") return false;
  const target = document.getElementById(id);
  if (!target) return false;
  target.scrollIntoView({ behavior: getScrollBehavior(), block: "start" });
  return true;
}

/**
 * Extracts the target hash id when `href` points to a hash on `currentPathname`,
 * ignoring trailing slashes on root paths and skipping query mismatches.
 */
export function parseSamePageHash(
  href: string,
  currentPathname?: string,
): string | null {
  const hashIndex = href.indexOf("#");
  if (hashIndex === -1) return null;

  const hash = href.slice(hashIndex + 1).trim();
  if (!hash) return null;

  const pathPart = href.slice(0, hashIndex);
  const pathWithoutQuery = pathPart.split("?")[0] || "/";
  const activePath =
    currentPathname ??
    (typeof window !== "undefined" ? window.location.pathname : "");

  return pathWithoutQuery === activePath ? hash : null;
}

/**
 * Intercepts clicks on `/path#id` links when the visitor is already on `/path`
 * so repeated clicks smoothly scroll back to `#id` instead of no-oping.
 */
export function handleSamePageHashClick(
  event: { preventDefault: () => void },
  href: string,
  options: { delayMs?: number } = {},
): boolean {
  if (typeof window === "undefined") return false;
  const hash = parseSamePageHash(href, window.location.pathname);
  if (!hash) return false;

  event.preventDefault();
  const nextHash = `#${hash}`;
  if (window.location.hash !== nextHash) {
    window.history.replaceState(null, "", href);
  }

  const runScroll = () => scrollToElementById(hash);
  if (options.delayMs && options.delayMs > 0) {
    window.setTimeout(runScroll, options.delayMs);
  } else {
    runScroll();
  }
  return true;
}
