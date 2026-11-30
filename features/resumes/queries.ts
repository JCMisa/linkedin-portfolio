import "server-only";
import { asc, eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { Resumes } from "@/db/schema";
import type { PublicResume } from "./constants";

/** Cache tag for resume reads; saveResumes calls updateTag(). */
export const RESUMES_TAG = "resumes";

const publicColumns = {
  id: Resumes.id,
  slug: Resumes.slug,
  title: Resumes.title,
  source: Resumes.source,
  url: Resumes.url,
  isDefault: Resumes.isDefault,
};

/** Every resume, in the owner's order (default first if not reordered). */
export async function getResumes(): Promise<PublicResume[]> {
  "use cache";
  cacheTag(RESUMES_TAG);
  cacheLife("hours");
  return db
    .select(publicColumns)
    .from(Resumes)
    .orderBy(asc(Resumes.sortOrder), asc(Resumes.createdAt));
}

export async function getResumeBySlug(
  slug: string,
): Promise<PublicResume | null> {
  "use cache";
  cacheTag(RESUMES_TAG);
  cacheLife("hours");
  const [row] = await db
    .select(publicColumns)
    .from(Resumes)
    .where(eq(Resumes.slug, slug))
    .limit(1);
  return row ?? null;
}

/** The home page's resume: the marked default, else the first one. */
export async function getDefaultResume(): Promise<PublicResume | null> {
  const resumes = await getResumes();
  return resumes.find((r) => r.isDefault) ?? resumes[0] ?? null;
}
