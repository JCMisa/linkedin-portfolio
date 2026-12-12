CREATE TABLE "chat_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"userId" integer NOT NULL,
	"question" text NOT NULL,
	"outcome" varchar(24) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "chat_logs_outcome_valid" CHECK ("chat_logs"."outcome" in ('answered', 'refused', 'rate_limited', 'error'))
);
--> statement-breakpoint
CREATE TABLE "project_views" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"projectId" uuid NOT NULL,
	"userId" integer,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "chat_logs" ADD CONSTRAINT "chat_logs_userId_users_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_views" ADD CONSTRAINT "project_views_projectId_projects_id_fk" FOREIGN KEY ("projectId") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_views" ADD CONSTRAINT "project_views_userId_users_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "chat_logs_user_created_idx" ON "chat_logs" USING btree ("userId","created_at");--> statement-breakpoint
CREATE INDEX "chat_logs_outcome_created_idx" ON "chat_logs" USING btree ("outcome","created_at");--> statement-breakpoint
CREATE INDEX "chat_logs_created_idx" ON "chat_logs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "project_views_project_created_idx" ON "project_views" USING btree ("projectId","created_at");--> statement-breakpoint
CREATE INDEX "project_views_created_idx" ON "project_views" USING btree ("created_at");