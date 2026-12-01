CREATE TABLE "comment_reactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"userId" integer NOT NULL,
	"commentId" uuid NOT NULL,
	"type" varchar(16) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "comment_reactions_type_valid" CHECK ("comment_reactions"."type" in ('like', 'celebrate', 'support', 'love', 'insightful', 'funny'))
);
--> statement-breakpoint
CREATE TABLE "project_shares" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"projectId" uuid NOT NULL,
	"userId" integer,
	"channel" varchar(16) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "project_shares_channel_valid" CHECK ("project_shares"."channel" in ('copy', 'linkedin', 'facebook', 'x', 'whatsapp', 'telegram', 'email', 'native'))
);
--> statement-breakpoint
ALTER TABLE "comments" ADD COLUMN "parentId" uuid;--> statement-breakpoint
ALTER TABLE "comments" ADD COLUMN "imageUrl" text;--> statement-breakpoint
ALTER TABLE "comments" ADD COLUMN "imagePublicId" text;--> statement-breakpoint
ALTER TABLE "comments" ADD COLUMN "gifUrl" text;--> statement-breakpoint
ALTER TABLE "comments" ADD COLUMN "gifId" varchar(64);--> statement-breakpoint
ALTER TABLE "comments" ADD COLUMN "edited_at" timestamp;--> statement-breakpoint
ALTER TABLE "comments" ADD COLUMN "hidden_at" timestamp;--> statement-breakpoint
ALTER TABLE "likes" ADD COLUMN "type" varchar(16) DEFAULT 'like' NOT NULL;--> statement-breakpoint
ALTER TABLE "comment_reactions" ADD CONSTRAINT "comment_reactions_userId_users_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comment_reactions" ADD CONSTRAINT "comment_reactions_commentId_comments_id_fk" FOREIGN KEY ("commentId") REFERENCES "public"."comments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_shares" ADD CONSTRAINT "project_shares_projectId_projects_id_fk" FOREIGN KEY ("projectId") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_shares" ADD CONSTRAINT "project_shares_userId_users_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "comment_reactions_user_comment_idx" ON "comment_reactions" USING btree ("userId","commentId");--> statement-breakpoint
CREATE INDEX "comment_reactions_comment_type_idx" ON "comment_reactions" USING btree ("commentId","type");--> statement-breakpoint
CREATE INDEX "project_shares_project_created_idx" ON "project_shares" USING btree ("projectId","created_at");--> statement-breakpoint
ALTER TABLE "comments" ADD CONSTRAINT "comments_parentId_comments_id_fk" FOREIGN KEY ("parentId") REFERENCES "public"."comments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "comments_project_parent_created_idx" ON "comments" USING btree ("projectId","parentId","created_at");--> statement-breakpoint
CREATE INDEX "comments_parent_created_idx" ON "comments" USING btree ("parentId","created_at");--> statement-breakpoint
-- Hand-written: one reaction per user per project. Remove duplicate likes
-- first, keeping each pair's newest row (id breaks created_at ties).
DELETE FROM "likes" AS a USING "likes" AS b
  WHERE a."userId" = b."userId" AND a."projectId" = b."projectId"
    AND (a."created_at", a."id") < (b."created_at", b."id");--> statement-breakpoint
CREATE UNIQUE INDEX "likes_user_project_idx" ON "likes" USING btree ("userId","projectId");--> statement-breakpoint
CREATE INDEX "likes_project_type_idx" ON "likes" USING btree ("projectId","type");--> statement-breakpoint
ALTER TABLE "comments" ADD CONSTRAINT "comments_not_empty" CHECK ("comments"."content" <> '' or "comments"."imageUrl" is not null or "comments"."gifUrl" is not null) NOT VALID;--> statement-breakpoint
ALTER TABLE "comments" ADD CONSTRAINT "comments_one_attachment" CHECK ("comments"."imageUrl" is null or "comments"."gifUrl" is null);--> statement-breakpoint
ALTER TABLE "comments" ADD CONSTRAINT "comments_image_pair" CHECK (("comments"."imageUrl" is null) = ("comments"."imagePublicId" is null));--> statement-breakpoint
ALTER TABLE "comments" ADD CONSTRAINT "comments_gif_pair" CHECK (("comments"."gifUrl" is null) = ("comments"."gifId" is null));--> statement-breakpoint
ALTER TABLE "likes" ADD CONSTRAINT "likes_type_valid" CHECK ("likes"."type" in ('like', 'celebrate', 'support', 'love', 'insightful', 'funny'));