CREATE TABLE "comment_mentions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"commentId" uuid NOT NULL,
	"mentionedUserId" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notification_reads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"userId" integer NOT NULL,
	"notificationId" varchar(160) NOT NULL,
	"read_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "headline" varchar(120);--> statement-breakpoint
ALTER TABLE "comment_mentions" ADD CONSTRAINT "comment_mentions_commentId_comments_id_fk" FOREIGN KEY ("commentId") REFERENCES "public"."comments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comment_mentions" ADD CONSTRAINT "comment_mentions_mentionedUserId_users_id_fk" FOREIGN KEY ("mentionedUserId") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_reads" ADD CONSTRAINT "notification_reads_userId_users_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "comment_mentions_comment_user_idx" ON "comment_mentions" USING btree ("commentId","mentionedUserId");--> statement-breakpoint
CREATE INDEX "comment_mentions_user_created_idx" ON "comment_mentions" USING btree ("mentionedUserId","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "notification_reads_user_notification_idx" ON "notification_reads" USING btree ("userId","notificationId");--> statement-breakpoint
CREATE INDEX "notification_reads_user_read_idx" ON "notification_reads" USING btree ("userId","read_at");