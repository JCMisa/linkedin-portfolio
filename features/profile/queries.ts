import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { PersonalInfo, type ExperiencesType } from "@/db/schema";
import {
  buildExperienceDashboard,
  type ExperienceDashboardData,
} from "./lib/experience-dashboard";

/** Cache tag for the single PersonalInfo row; profile actions call updateTag(). */
export const PERSONAL_INFO_TAG = "personalInfo";

export async function getPersonalInfo() {
  "use cache";
  cacheTag(PERSONAL_INFO_TAG);
  cacheLife("hours");
  const [row] = await db.select().from(PersonalInfo).limit(1);
  return row ?? null;
}

/**
 * Cached experience dashboard payload. Evaluates `new Date()` inside the
 * `"use cache"` boundary so `/experiences` stays a static prerendered shell.
 */
export async function getExperienceDashboardData(): Promise<{
  experiences: ExperiencesType[];
  dashboard: ExperienceDashboardData;
  skillsCatalog: NonNullable<
    Awaited<ReturnType<typeof getPersonalInfo>>
  >["skills"];
}> {
  "use cache";
  cacheTag(PERSONAL_INFO_TAG);
  cacheLife("hours");

  const info = await getPersonalInfo();
  const experiences = Array.isArray(info?.experiences) ? info.experiences : [];
  const skillsCatalog = Array.isArray(info?.skills) ? info.skills : [];

  return {
    experiences,
    skillsCatalog,
    dashboard: buildExperienceDashboard(experiences, skillsCatalog, new Date()),
  };
}
