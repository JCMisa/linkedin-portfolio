import "server-only";
import { desc, eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { Feedback, Users } from "@/db/schema";
import { USERS_TAG } from "@/features/users/queries";

/** Cache tag for public feedback reads; feedback actions call updateTag(). */
export const FEEDBACK_TAG = "feedback";

/** Approved feedback for the profile (public fields only). */
export async function getApprovedFeedback() {
  "use cache";
  cacheTag(FEEDBACK_TAG, USERS_TAG);
  cacheLife("hours");
  return db
    .select({
      id: Feedback.id,
      rating: Feedback.rating,
      message: Feedback.message,
      headline: Feedback.headline,
      reviewedAt: Feedback.reviewedAt,
      name: Users.name,
      image: Users.image,
    })
    .from(Feedback)
    .innerJoin(Users, eq(Feedback.userId, Users.id))
    .where(eq(Feedback.status, "approved"))
    .orderBy(desc(Feedback.reviewedAt));
}
export type PublicFeedback = Awaited<
  ReturnType<typeof getApprovedFeedback>
>[number];

/** The signed-in user's own entry (per-user: never cache). */
export async function getFeedbackByUser(userId: number) {
  const [row] = await db
    .select({
      id: Feedback.id,
      rating: Feedback.rating,
      message: Feedback.message,
      headline: Feedback.headline,
      status: Feedback.status,
      updatedAt: Feedback.updatedAt,
    })
    .from(Feedback)
    .where(eq(Feedback.userId, userId))
    .limit(1);
  return row ?? null;
}
export type OwnFeedback = NonNullable<
  Awaited<ReturnType<typeof getFeedbackByUser>>
>;
