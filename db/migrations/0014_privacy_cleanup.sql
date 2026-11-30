ALTER TABLE "contact_inquiries" DROP CONSTRAINT "contact_inquiries_userId_users_id_fk";
--> statement-breakpoint
ALTER TABLE "contact_inquiries" ADD CONSTRAINT "contact_inquiries_userId_users_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "personalInfo" DROP COLUMN "itResumeLink";--> statement-breakpoint
ALTER TABLE "personalInfo" DROP COLUMN "vaResumeLink";