"use server";

import { eq, inArray } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { updateTag } from "next/cache";
import { db } from "@/db";
import { Resumes } from "@/db/schema";
import { deleteImage } from "@/lib/cloudinary";
import { ActionError } from "@/lib/errors";
import { adminActionClient } from "@/lib/safe-action";
import { slugify } from "./constants";
import { RESUMES_TAG } from "./queries";
import { saveResumesSchema } from "./schemas";

/**
 * Owner only: replaces the whole resume list in one batch (one transaction):
 * removed entries are deleted (with their view/download stats), edited ones
 * updated, new ones inserted, list order saved and exactly one default set.
 * Slugs are created once and never change, so shared links keep working.
 */
export const saveResumes = adminActionClient
  .inputSchema(saveResumesSchema)
  .action(async ({ parsedInput: { resumes } }) => {
    const existing = await db
      .select({
        id: Resumes.id,
        slug: Resumes.slug,
        source: Resumes.source,
        url: Resumes.url,
      })
      .from(Resumes);
    const byId = new Map(existing.map((r) => [r.id, r]));

    if (resumes.some((r) => r.id && !byId.has(r.id))) {
      throw new ActionError(
        "A resume changed in another tab. Reload and try again.",
      );
    }

    const keptIds = new Set(resumes.flatMap((r) => (r.id ? [r.id] : [])));
    const removed = existing.filter((r) => !keptIds.has(r.id));

    const defaultIndex = Math.max(
      0,
      resumes.findIndex((r) => r.isDefault),
    );
    const usedSlugs = new Set(
      existing.filter((r) => keptIds.has(r.id)).map((r) => r.slug),
    );
    const uniqueSlug = (title: string) => {
      const base = slugify(title);
      let slug = base;
      for (let n = 2; usedSlugs.has(slug); n++) slug = `${base}-${n}`;
      usedSlugs.add(slug);
      return slug;
    };

    const now = new Date();
    const queries: BatchItem<"pg">[] = [];
    if (removed.length > 0) {
      queries.push(
        db.delete(Resumes).where(
          inArray(
            Resumes.id,
            removed.map((r) => r.id),
          ),
        ),
      );
    }
    // Clear the old default first: a partial unique index allows only one
    queries.push(
      db
        .update(Resumes)
        .set({ isDefault: false })
        .where(eq(Resumes.isDefault, true)),
    );
    resumes.forEach((r, index) => {
      const values = {
        title: r.title,
        source: r.source,
        url: r.url,
        sortOrder: index,
        isDefault: index === defaultIndex,
        updatedAt: now,
      };
      queries.push(
        r.id
          ? db.update(Resumes).set(values).where(eq(Resumes.id, r.id))
          : db.insert(Resumes).values({ ...values, slug: uniqueSlug(r.title) }),
      );
    });

    await db.batch(queries as [BatchItem<"pg">, ...BatchItem<"pg">[]]);

    // Best-effort cleanup of uploaded PDFs nobody points to anymore
    const stillUsed = new Set(resumes.map((r) => r.url));
    const orphaned = existing.filter(
      (r) => r.source === "upload" && !stillUsed.has(r.url),
    );
    await Promise.all(orphaned.map((r) => deleteImage(r.url)));

    updateTag(RESUMES_TAG);
    return { count: resumes.length };
  });
