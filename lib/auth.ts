import "server-only";
import { cache } from "react";
import { auth } from "@clerk/nextjs/server";
import { unstable_rethrow } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { Users, type UsersType } from "@/db/schema";
import { env } from "@/lib/env";
import { ActionError } from "@/lib/errors";

/**
 * Server-only auth helpers. This file is intentionally NOT a "use server"
 * module, so none of these functions are exposed as callable server actions.
 *
 * Authorization model: exactly one owner, identified by their Clerk user id
 * (OWNER_CLERK_USER_ID). The `users.role` column is display-only, so editing
 * the database can never grant someone management rights.
 */

/** True when this user row belongs to the portfolio owner. */
export function isOwner(user: Pick<UsersType, "userId"> | null | undefined) {
  return !!user && user.userId === env.OWNER_CLERK_USER_ID;
}

/** Returns the signed-in user's DB record, or null. Memoized per request. */
export const getSessionUser = cache(async (): Promise<UsersType | null> => {
  try {
    const { userId } = await auth();
    if (!userId) return null;

    const [user] = await db
      .select()
      .from(Users)
      .where(eq(Users.userId, userId))
      .limit(1);

    return user ?? null;
  } catch (error) {
    // Let Next's own signals through: while a page prerenders, `auth()`
    // throws to mark the caller as request-time. Swallowing that made the
    // feed query run anyway, and Next then aborted its in-flight fetch.
    unstable_rethrow(error);
    return null;
  }
});

/** Throws unless a user is signed in and exists in the DB. */
export async function requireUser(): Promise<UsersType> {
  const user = await getSessionUser();
  if (!user) throw new ActionError("Please sign in to continue.");
  return user;
}

/** Throws unless the signed-in user is the portfolio owner. */
export async function requireOwner(): Promise<UsersType> {
  const user = await requireUser();
  if (!isOwner(user))
    throw new ActionError("You don't have permission to do that.");
  return user;
}

/**
 * What the browser may know about the signed-in user (GET /api/users).
 * No email, Clerk id or internal role.
 */
export type Viewer = {
  id: number;
  name: string;
  image: string | null;
  headline: string | null;
  isOwner: boolean;
};

export function toViewer(user: UsersType): Viewer {
  return {
    id: user.id,
    name: user.name,
    image: user.image,
    headline: user.headline,
    isOwner: isOwner(user),
  };
}
