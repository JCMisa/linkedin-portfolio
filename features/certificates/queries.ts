import "server-only";
import {
  and,
  count,
  desc,
  getTableColumns,
  ilike,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { Certificates } from "@/db/schema";
import { afterCursor, cursorTime, toPage } from "@/lib/keyset";
import { CERTIFICATES_PAGE_SIZE } from "./constants";
import {
  buildCertificatesDashboard,
  type CertificatesDashboardStats,
} from "./lib/dashboard";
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

export async function getCertificatesDashboardStats(): Promise<CertificatesDashboardStats> {
  "use cache";
  cacheTag(CERTIFICATES_TAG);
  cacheLife("hours");

  const rows = await db
    .select({
      title: Certificates.title,
      description: Certificates.description,
      acquiredDate: Certificates.acquiredDate,
      createdAt: Certificates.createdAt,
    })
    .from(Certificates);

  return buildCertificatesDashboard(rows);
}

/** Newest first; a certificate without a date sorts by when it was added. */
const sortKey = sql`coalesce(${Certificates.acquiredDate}, ${Certificates.createdAt})`;

const escapeLike = (text: string) => text.replace(/[\\%_]/g, "\\$&");
const MAX_SEARCH_WORDS = 6;

function certificateConditions({
  q,
  year,
}: Pick<CertificatesQuery, "q" | "year">) {
  const conditions: SQL[] = [];
  const words = (q ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, MAX_SEARCH_WORDS);

  for (const word of words) {
    const like = `%${escapeLike(word)}%`;
    conditions.push(
      or(
        ilike(Certificates.title, like),
        ilike(Certificates.description, like),
      )!,
    );
  }

  if (year) {
    conditions.push(
      sql`extract(year from (${Certificates.acquiredDate} at time zone 'UTC')) = ${year}`,
    );
  }

  return conditions;
}

/**
 * One page of /certificates, optionally filtered by `q` and `year`.
 * Cursor = "<sort timestamp>|<id>" of the last certificate on the previous page.
 */
export async function getCertificatesPage({
  q,
  year,
  cursor,
  limit,
}: CertificatesQuery) {
  const filters = certificateConditions({ q, year });
  const after = afterCursor(cursor, sortKey, Certificates.id);

  const [rows, total] = await Promise.all([
    db
      .select({
        ...getTableColumns(Certificates),
        // Full precision as text, so the cursor matches the row exactly
        sortAt: cursorTime(sortKey),
      })
      .from(Certificates)
      .where(and(...filters, after))
      .orderBy(desc(sortKey), desc(Certificates.id))
      .limit(limit + 1),
    cursor
      ? null
      : db
          .select({ value: count() })
          .from(Certificates)
          .where(and(...filters))
          .then(([row]) => row?.value ?? 0),
  ]);

  const page = toPage(rows, limit, (c) => `${c.sortAt}|${c.id}`);
  return {
    items: page.items.map(({ sortAt: _sortAt, ...certificate }) => certificate),
    nextCursor: page.nextCursor,
    total,
  };
}

/** The first page, rendered into the static /certificates page. */
export async function getFirstCertificatesPage() {
  "use cache";
  cacheTag(CERTIFICATES_TAG);
  cacheLife("hours");
  return getCertificatesPage({ limit: CERTIFICATES_PAGE_SIZE });
}

/** All certificates newest-first for the owner CMS table. */
export async function getAllCertificates() {
  "use cache";
  cacheTag(CERTIFICATES_TAG);
  cacheLife("hours");
  return db
    .select()
    .from(Certificates)
    .orderBy(desc(sortKey), desc(Certificates.id));
}
