ALTER TABLE "comments" ADD COLUMN "replyToId" uuid;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "notificationsSeenAt" timestamp;--> statement-breakpoint
ALTER TABLE "comments" ADD CONSTRAINT "comments_replyToId_comments_id_fk" FOREIGN KEY ("replyToId") REFERENCES "public"."comments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "comments_reply_to_idx" ON "comments" USING btree ("replyToId");--> statement-breakpoint
CREATE INDEX "comments_created_idx" ON "comments" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "contact_inquiries_created_idx" ON "contact_inquiries" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "feedback_updated_idx" ON "feedback" USING btree ("updated_at");--> statement-breakpoint
CREATE INDEX "likes_created_idx" ON "likes" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "project_shares_created_idx" ON "project_shares" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "users_created_idx" ON "users" USING btree ("createdAt");