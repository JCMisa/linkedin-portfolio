import "server-only";
import { desc, getTableColumns, sql, type SQL } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { Certificates } from "@/db/schema";
import { CERTIFICATES_PAGE_SIZE } from "./constants";
import type { CertificatesQuery } from "./schemas";

/** Cache tag shared by all certificate reads; mutations call updateTag(). */
export const CERTIFICATES_TAG = "certificates";

export async function getLatestCertificates(limit: number) {
  "use cache";
  cacheTag(CERTIFICATES_TAG);
  cacheLife("hours");
  return db
    .select()
    .from(Certificates)
    .orderBy(desc(Certificates.acquiredDate))
    .limit(limit);
}

/** Newest first; a certificate without a date sorts by when it was added. */
const sortKey = sql`coalesce(${Certificates.acquiredDate}, ${Certificates.createdAt})`;

/**
 * One page of /certificates. Cursor = "<sort timestamp>|<id>" of the last
 * certificate on the previous page (validated by certificatesQuerySchema).
 */
export async function getCertificatesPage({
  cursor,
  limit,
}: CertificatesQuery) {
  let after: SQL | undefined;
  if (cursor) {
    const [at, id] = cursor.split("|");
    after = sql`(${sortKey}, ${Certificates.id}) < (${at}::timestamp, ${id}::uuid)`;
  }

  const rows = await db
    .select({
      ...getTableColumns(Certificates),
      // Full precision as text, so the cursor matches the row exactly
      sortAt: sql<string>`to_char(${sortKey}, 'YYYY-MM-DD"T"HH24:MI:SS.US')`,
    })
    .from(Certificates)
    .where(after)
    .orderBy(desc(sortKey), desc(Certificates.id))
    .limit(limit + 1);

  const page = rows.slice(0, limit);
  const last = page.at(-1);
  return {
    items: page.map(({ sortAt: _sortAt, ...certificate }) => certificate),
    nextCursor:
      rows.length > limit && last ? `${last.sortAt}|${last.id}` : null,
  };
}

/** The first page, rendered into the static /certificates page. */
export async function getFirstCertificatesPage() {
  "use cache";
  cacheTag(CERTIFICATES_TAG);
  cacheLife("hours");
  return getCertificatesPage({ limit: CERTIFICATES_PAGE_SIZE });
}
