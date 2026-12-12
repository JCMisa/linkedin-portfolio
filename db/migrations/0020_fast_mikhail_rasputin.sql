CREATE INDEX "certificates_acquired_idx" ON "certificates" USING btree ("acquiredDate");--> statement-breakpoint
CREATE INDEX "comment_reactions_user_created_idx" ON "comment_reactions" USING btree ("userId","created_at");--> statement-breakpoint
CREATE INDEX "comments_user_created_idx" ON "comments" USING btree ("userId","created_at");--> statement-breakpoint
CREATE INDEX "comments_hidden_idx" ON "comments" USING btree ("hidden_at") WHERE "comments"."hidden_at" is not null;--> statement-breakpoint
CREATE INDEX "contact_inquiries_user_created_idx" ON "contact_inquiries" USING btree ("userId","created_at");--> statement-breakpoint
CREATE INDEX "likes_project_created_idx" ON "likes" USING btree ("projectId","created_at");--> statement-breakpoint
CREATE INDEX "project_shares_user_created_idx" ON "project_shares" USING btree ("userId","created_at");--> statement-breakpoint
CREATE INDEX "projects_created_id_idx" ON "projects" USING btree ("created_at","id");--> statement-breakpoint
CREATE INDEX "projects_featured_created_idx" ON "projects" USING btree ("featured","created_at");--> statement-breakpoint
CREATE INDEX "projects_category_created_idx" ON "projects" USING btree ("category","created_at");