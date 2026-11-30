CREATE TABLE "concerns" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"userId" integer NOT NULL,
	"name" varchar(100) NOT NULL,
	"email" varchar(255) NOT NULL,
	"topic" varchar(16) NOT NULL,
	"subject" varchar(120) NOT NULL,
	"message" text NOT NULL,
	"status" varchar(16) DEFAULT 'new' NOT NULL,
	"resolved_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "concerns_topic_valid" CHECK ("concerns"."topic" in ('project', 'job', 'collaboration', 'question', 'other')),
	CONSTRAINT "concerns_status_valid" CHECK ("concerns"."status" in ('new', 'in_progress', 'resolved'))
);
--> statement-breakpoint
ALTER TABLE "concerns" ADD CONSTRAINT "concerns_userId_users_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "concerns_user_idx" ON "concerns" USING btree ("userId");--> statement-breakpoint
CREATE INDEX "concerns_status_idx" ON "concerns" USING btree ("status");--> statement-breakpoint
CREATE INDEX "concerns_created_idx" ON "concerns" USING btree ("created_at");