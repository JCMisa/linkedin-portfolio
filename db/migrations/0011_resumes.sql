CREATE TABLE "resumes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" varchar(80) NOT NULL,
	"slug" varchar(80) NOT NULL,
	"source" varchar(8) NOT NULL,
	"url" text NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "resumes_source_valid" CHECK ("resumes"."source" in ('upload', 'link'))
);
--> statement-breakpoint
ALTER TABLE "resume_downloads" DROP CONSTRAINT "resume_downloads_resume_valid";--> statement-breakpoint
ALTER TABLE "resume_downloads" ALTER COLUMN "resume" DROP NOT NULL;--> statement-breakpoint
-- Hand-written: seed the two existing resumes from personalInfo (IT is the
-- default), then link the existing download rows before enforcing NOT NULL.
INSERT INTO "resumes" ("title", "slug", "source", "url", "is_default", "sort_order")
SELECT 'IT resume', 'it', 'link',
  COALESCE(NULLIF((SELECT "itResumeLink" FROM "personalInfo" LIMIT 1), ''),
    'https://drive.google.com/file/d/1xYahrMC5zf9qmsRX7_zzENlS31eMue29/view?usp=drive_link'),
  true, 0
UNION ALL
SELECT 'VA resume', 'va', 'link',
  COALESCE(NULLIF((SELECT "vaResumeLink" FROM "personalInfo" LIMIT 1), ''),
    'https://drive.google.com/file/d/1kMA1kKR1O6FpwRNBtsK29ChQafxFEkHi/view?usp=drive_link'),
  false, 1;--> statement-breakpoint
ALTER TABLE "resume_downloads" ADD COLUMN "resume_id" uuid;--> statement-breakpoint
UPDATE "resume_downloads" AS d SET "resume_id" = r."id"
  FROM "resumes" AS r WHERE r."slug" = d."resume";--> statement-breakpoint
DELETE FROM "resume_downloads" WHERE "resume_id" IS NULL;--> statement-breakpoint
ALTER TABLE "resume_downloads" ALTER COLUMN "resume_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "resume_downloads" ADD COLUMN "action" varchar(8) DEFAULT 'download' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "resumes_slug_idx" ON "resumes" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "resumes_one_default_idx" ON "resumes" USING btree ("is_default") WHERE "resumes"."is_default";--> statement-breakpoint
ALTER TABLE "resume_downloads" ADD CONSTRAINT "resume_downloads_resume_id_resumes_id_fk" FOREIGN KEY ("resume_id") REFERENCES "public"."resumes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "resume_downloads_resume_idx" ON "resume_downloads" USING btree ("resume_id");--> statement-breakpoint
ALTER TABLE "resume_downloads" ADD CONSTRAINT "resume_downloads_action_valid" CHECK ("resume_downloads"."action" in ('view', 'download'));