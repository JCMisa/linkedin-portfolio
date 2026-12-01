import { Webhook } from "svix";
import { headers } from "next/headers";
import { WebhookEvent } from "@clerk/nextjs/server";
import { db } from "@/db";
import { Users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { revalidateTag } from "next/cache";
import { after } from "next/server";
import { USERS_TAG } from "@/features/users/queries";
import { commentImagesOfUser } from "@/features/projects/lib/comment-writes";
import { deleteImage } from "@/lib/cloudinary";
import {
  COMMENTS_TAG,
  LIKES_TAG,
  SHARES_TAG,
} from "@/features/projects/queries";
import { FEEDBACK_TAG } from "@/features/feedback/queries";
import { CONCERNS_TAG } from "@/features/concerns/queries";

import { env } from "@/lib/env";
export async function POST(req: Request) {
  const WEBHOOK_SECRET = env.CLERK_WEBHOOK_SECRET;

  // Get headers
  const headerPayload = await headers();
  const svix_id = headerPayload.get("svix-id");
  const svix_timestamp = headerPayload.get("svix-timestamp");
  const svix_signature = headerPayload.get("svix-signature");

  if (!svix_id || !svix_timestamp || !svix_signature) {
    console.error("Missing svix headers:", {
      svix_id,
      svix_timestamp,
      svix_signature,
    });
    return new Response("Missing svix headers", { status: 400 });
  }

  // Verify the signature against the RAW body (re-serialized JSON can differ
  // byte-for-byte from what Clerk signed), then parse it ourselves: svix v2's
  // verify() no longer returns the parsed payload.
  const body = await req.text();

  const wh = new Webhook(WEBHOOK_SECRET);
  let evt: WebhookEvent;

  try {
    wh.verify(body, {
      "svix-id": svix_id,
      "svix-timestamp": svix_timestamp,
      "svix-signature": svix_signature,
    });
    evt = JSON.parse(body) as WebhookEvent;
  } catch (err) {
    console.error("Webhook verification failed:", err);
    return new Response("Invalid webhook signature", { status: 400 });
  }

  const eventType = evt.type;
  console.log(`📩 Received webhook: ${eventType}`);

  try {
    switch (eventType) {
      case "user.created":
      case "user.updated": {
        const { id, email_addresses, image_url, first_name, last_name } =
          evt.data;

        // Get primary email or null (don't create fake emails)
        const primaryEmail = email_addresses?.find(
          (email) => email.id === email_addresses[0]?.id,
        )?.email_address;

        if (!primaryEmail && eventType === "user.created") {
          console.error(`❌ User ${id} has no email address`);
          // Still return 200 so Clerk doesn't retry, but log the error
          return new Response("User has no email", { status: 200 });
        }

        const fullName =
          `${first_name ?? ""} ${last_name ?? ""}`.trim() || "Anonymous User";

        // For updates, only update email if provided
        const updateData: Partial<typeof Users.$inferInsert> = {
          name: fullName,
          image: image_url,
          updatedAt: new Date(),
        };

        if (primaryEmail) {
          updateData.email = primaryEmail;
        }

        await db
          .insert(Users)
          .values({
            userId: id,
            name: fullName,
            email: primaryEmail || `temp-${id}@placeholder.com`, // Temporary for insert
            image: image_url,
          })
          .onConflictDoUpdate({
            target: Users.userId,
            set: updateData,
          });

        // Member count, liker/commenter names and avatars
        revalidateTag(USERS_TAG, "max");
        console.log(
          `✅ User: ${id} ${eventType === "user.created" ? "created" : "updated"}`,
        );
        break;
      }

      case "user.deleted": {
        const { id } = evt.data;

        // Read before the cascade removes the comment rows
        const images = await commentImagesOfUser(id as string);

        // Soft delete or hard delete - here we hard delete
        await db.delete(Users).where(eq(Users.userId, id as string));
        if (images.length > 0) {
          after(() => Promise.all(images.map(deleteImage)));
        }
        // Their likes, comments, feedback and messages go with them (FK cascade)
        revalidateTag(USERS_TAG, "max");
        revalidateTag(LIKES_TAG, "max");
        revalidateTag(COMMENTS_TAG, "max");
        revalidateTag(SHARES_TAG, "max");
        revalidateTag(FEEDBACK_TAG, "max");
        revalidateTag(CONCERNS_TAG, "max");
        console.log(`🗑️ User ${id} deleted from database`);
        break;
      }

      default:
        console.log(`ℹ️ Unhandled event type: ${eventType}`);
    }

    return new Response("Webhook processed successfully", { status: 200 });
  } catch (error) {
    console.error("❌ Database operation failed:", error);
    // Return 500 so Clerk will retry (webhooks should be idempotent)
    return new Response(
      JSON.stringify({
        error: "Database operation failed",
        details: String(error),
      }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}
