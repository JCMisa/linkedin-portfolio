/**
 * The sign-in page's URL, remembering where to come back to. Only paths on
 * this site are kept (Clerk also refuses other origins).
 */
export function signInHref(path: string): string {
  const useless =
    path === "/" ||
    !path.startsWith("/") ||
    path.startsWith("//") ||
    path.startsWith("/\\") ||
    /[\u0000-\u001f\u007f]/.test(path) ||
    /^\/sign-(in|up)(\/|\?|#|$)/.test(path);
  return useless ? "/sign-in" : withReturn("/sign-in", path);
}

/**
 * Switching between the auth pages: passes `redirect_url` on as it came (it
 * may be a full URL that Clerk wrote). Clerk checks it before redirecting.
 */
export function withReturn(
  page: "/sign-in" | "/sign-up",
  returnTo: string | null,
): string {
  return returnTo
    ? `${page}?redirect_url=${encodeURIComponent(returnTo)}`
    : page;
}
