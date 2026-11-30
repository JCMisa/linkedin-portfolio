import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { getSessionUser, isOwner } from "@/lib/auth";

/**
 * The owner's user record for this request, or a 404 for everyone else
 * (signed out included), so /admin doesn't even confirm it exists.
 *
 * Next renders layouts and pages in parallel, so a check in the admin layout
 * alone would not stop a page from loading its data: every admin page and
 * admin query calls this itself. `cache` makes the repeat calls in one
 * request share a single session lookup.
 */
export const assertOwner = cache(async () => {
  const user = await getSessionUser();
  if (!isOwner(user)) notFound();
  return user!;
});
