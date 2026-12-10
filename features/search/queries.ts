import "server-only";
import { desc } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { Certificates, Projects } from "@/db/schema";
import { PROJECTS_TAG } from "@/features/projects/queries";
import { CERTIFICATES_TAG } from "@/features/certificates/queries";
import { getPersonalInfo, PERSONAL_INFO_TAG } from "@/features/profile/queries";
import { richTextToPlainText } from "@/lib/rich-text";
import type { SearchItem } from "./constants";

/** Long descriptions still match on their opening; this keeps the payload small. */
const clip = (text: string | null | undefined, max = 400) =>
  (text ?? "").slice(0, max);

const monthYear = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-06-08" → "Jun 2026" (left as-is if it isn't a date). */
function formatMonth(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : monthYear.format(date);
}

/**
 * Everything the navbar search can find, as one small list the browser
 * filters as you type. Public data only (no users, comments or inquiries).
 */
export async function getSearchIndex(): Promise<SearchItem[]> {
  "use cache";
  cacheTag(PROJECTS_TAG, CERTIFICATES_TAG, PERSONAL_INFO_TAG);
  cacheLife("hours");

  const [projects, certificates, info] = await Promise.all([
    db
      .select({
        id: Projects.id,
        title: Projects.title,
        description: Projects.description,
        techStacks: Projects.techStacks,
      })
      .from(Projects)
      .orderBy(desc(Projects.createdAt)),
    db
      .select({
        id: Certificates.id,
        title: Certificates.title,
        description: Certificates.description,
        acquiredDate: Certificates.acquiredDate,
      })
      .from(Certificates)
      .orderBy(desc(Certificates.acquiredDate)),
    getPersonalInfo(),
  ]);

  return [
    ...projects.map((p): SearchItem => ({
      kind: "project",
      id: p.id,
      title: p.title,
      subtitle: (p.techStacks ?? []).slice(0, 4).join(" · ") || undefined,
      href: `/projects/${p.id}`,
      keywords: [
        ...(p.techStacks ?? []),
        clip(richTextToPlainText(p.description ?? "")),
      ],
    })),
    ...(info?.experiences ?? []).map((e): SearchItem => ({
      kind: "experience",
      id: e.id,
      title: e.title,
      subtitle: `${formatMonth(e.dateFrom)} – ${e.dateTo ? formatMonth(e.dateTo) : "Present"}`,
      href: `/experiences#experience-${e.id}`,
      keywords: [clip(richTextToPlainText(e.description ?? ""))],
    })),
    ...certificates.map((c): SearchItem => ({
      kind: "certificate",
      id: c.id,
      title: c.title,
      subtitle: c.acquiredDate ? monthYear.format(c.acquiredDate) : undefined,
      href: "/certificates",
      keywords: [clip(richTextToPlainText(c.description ?? ""))],
    })),
    ...(info?.skills ?? []).map((s): SearchItem => ({
      kind: "skill",
      id: s.id,
      title: s.title,
      subtitle: s.items.slice(0, 6).join(" · "),
      href: "/profile#skills",
      keywords: [...s.items, clip(s.description, 200)],
    })),
  ];
}
