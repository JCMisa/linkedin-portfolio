import "server-only";
import { and, count, desc, eq, sql, type SQL } from "drizzle-orm";
import { connection } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { Concerns, ContactInquiries, Users } from "@/db/schema";
import {
  topicLabel,
  type ConcernStatus,
  type ConcernTopic,
} from "@/features/concerns/constants";
import type { InboxItemRef, InboxParams, InboxSource } from "./constants";
import { voiceCallStatus } from "@/features/contact/queries";
import { cursorTime, splitCursor, toPage } from "@/lib/keyset";
import { assertOwner } from "./guard";

/*
 * Owner-only reads for /admin/inbox. Contact-form messages (Concerns) and
 * voice calls (ContactInquiries) are merged into one list, loaded in batches
 * (the page renders the first, /api/admin/inbox the rest). Never cached.
 */

const PAGE_SIZE = 30;

const voiceStatus = voiceCallStatus;

export type InboxItem = {
  source: InboxSource;
  id: string;
  name: string;
  image: string | null;
  title: string;
  preview: string;
  topic: ConcernTopic | null;
  status: ConcernStatus;
  createdAt: Date;
};

export type InboxList = {
  items: InboxItem[];
  nextCursor: string | null;
  /**
   * Per status for the current type filter (ignores the status filter).
   * Only on the first batch.
   */
  counts: Record<ConcernStatus | "all", number> | null;
};

/*
 * Both tables are read in the same order, newest first, with ties broken by
 * source then id, so the merged list can continue from a single cursor:
 * "<created_at>|<source>|<id>" of the last item shown.
 */
function afterInboxCursor(
  cursor: string | undefined,
  source: InboxSource,
  createdAt: unknown,
  id: unknown,
): SQL | undefined {
  if (!cursor) return undefined;
  const { at, key } = splitCursor(cursor);
  const [lastSource, lastId] = key.split("|");
  // collate "C": plain byte order, the same order byNewest uses below
  return sql`(${createdAt}, ${source}::text collate "C", ${id}::text collate "C") < (${at}::timestamp, ${lastSource}::text, ${lastId}::text)`;
}

/** Id order for both tables: their text, byte by byte. */
const idOrder = (id: unknown) => desc(sql`${id}::text collate "C"`);

/** Plain code-unit comparison (no locale rules), descending. */
const desc3 = (a: string, b: string) => (a < b ? 1 : a > b ? -1 : 0);

const byNewest = (
  a: { at: string; source: string; id: string },
  b: { at: string; source: string; id: string },
) =>
  // Same fixed-width time format, so text order is time order
  desc3(a.at, b.at) || desc3(a.source, b.source) || desc3(a.id, b.id);

/** One batch of the merged inbox, newest first. */
export async function getInbox({
  status,
  type,
  cursor,
}: Pick<InboxParams, "status" | "type"> & {
  cursor?: string;
}): Promise<InboxList> {
  await assertOwner();
  await connection();

  const wantsMessages = type !== "voice";
  const wantsVoice = type === "all" || type === "voice";
  const topic =
    type === "all" || type === "form" || type === "voice" ? null : type;

  const none = sql`false`;
  const messageType: SQL | undefined = !wantsMessages
    ? none
    : topic
      ? eq(Concerns.topic, topic)
      : undefined;
  const voiceType: SQL | undefined = wantsVoice ? undefined : none;

  const [[messages, calls], counts] = await Promise.all([
    db.batch([
      db
        .select({
          id: Concerns.id,
          name: Concerns.name,
          image: Users.image,
          subject: Concerns.subject,
          message: sql<string>`left(${Concerns.message}, 200)`,
          topic: Concerns.topic,
          status: Concerns.status,
          createdAt: Concerns.createdAt,
          at: cursorTime(Concerns.createdAt),
        })
        .from(Concerns)
        .innerJoin(Users, eq(Users.id, Concerns.userId))
        .where(
          and(
            messageType,
            status === "all" ? undefined : eq(Concerns.status, status),
            afterInboxCursor(
              cursor,
              "message",
              Concerns.createdAt,
              Concerns.id,
            ),
          ),
        )
        .orderBy(desc(Concerns.createdAt), idOrder(Concerns.id))
        .limit(PAGE_SIZE + 1),
      db
        .select({
          id: ContactInquiries.id,
          visitorName: ContactInquiries.visitorName,
          accountName: Users.name,
          image: Users.image,
          purpose: ContactInquiries.purpose,
          summary: sql<string | null>`left(${ContactInquiries.summary}, 200)`,
          status: voiceStatus,
          createdAt: ContactInquiries.createdAt,
          at: cursorTime(ContactInquiries.createdAt),
        })
        .from(ContactInquiries)
        .leftJoin(Users, eq(Users.id, ContactInquiries.userId))
        .where(
          and(
            voiceType,
            status === "all" ? undefined : sql`(${voiceStatus}) = ${status}`,
            afterInboxCursor(
              cursor,
              "voice",
              ContactInquiries.createdAt,
              ContactInquiries.id,
            ),
          ),
        )
        .orderBy(desc(ContactInquiries.createdAt), idOrder(ContactInquiries.id))
        .limit(PAGE_SIZE + 1),
    ]),
    cursor ? null : getInboxCounts(messageType, voiceType),
  ]);

  // Each table returned up to PAGE_SIZE + 1 rows after the cursor, so the
  // first PAGE_SIZE of the merged list are exactly the next batch.
  const merged = [
    ...messages.map((m) => ({
      at: m.at,
      item: {
        source: "message" as const,
        id: m.id,
        name: m.name,
        image: m.image,
        title: m.subject,
        preview: m.message,
        topic: m.topic,
        status: m.status,
        createdAt: m.createdAt,
      },
    })),
    ...calls.map((c) => ({
      at: c.at,
      item: {
        source: "voice" as const,
        id: c.id,
        name: c.visitorName || c.accountName || "Guest",
        image: c.image,
        title: c.purpose || "Voice call",
        preview: c.summary ?? "",
        topic: null,
        status: c.status,
        createdAt: c.createdAt,
      },
    })),
  ].sort((a, b) =>
    byNewest(
      { at: a.at, source: a.item.source, id: a.item.id },
      { at: b.at, source: b.item.source, id: b.item.id },
    ),
  );

  const page = toPage(
    merged,
    PAGE_SIZE,
    ({ at, item }) => `${at}|${item.source}|${item.id}`,
  );
  return {
    items: page.items.map(({ item }) => item),
    nextCursor: page.nextCursor,
    counts,
  };
}

/** Status counts for the tabs (first batch only). */
async function getInboxCounts(
  messageType: SQL | undefined,
  voiceType: SQL | undefined,
) {
  const [messageCounts, voiceCounts] = await db.batch([
    db
      .select({ status: Concerns.status, n: count() })
      .from(Concerns)
      .where(messageType)
      .groupBy(Concerns.status),
    db
      .select({ status: voiceStatus, n: count() })
      .from(ContactInquiries)
      .where(voiceType)
      .groupBy(sql`1`),
  ]);
  const counts = { all: 0, new: 0, in_progress: 0, resolved: 0 };
  for (const row of [...messageCounts, ...voiceCounts]) {
    counts[row.status] += row.n;
    counts.all += row.n;
  }
  return counts;
}

export type InboxDetail = {
  source: InboxSource;
  id: string;
  name: string;
  image: string | null;
  title: string;
  topicLabel: string;
  status: ConcernStatus;
  createdAt: Date;
  /** The full message, or the call summary. */
  body: string;
  /** Where to reply, and where that address came from. */
  email: { address: string; from: "form" | "call" | "account" } | null;
  phone: string | null;
  /** The signed-in account behind it, if it still exists. */
  account: { name: string; email: string } | null;
  transcript: { role: "user" | "assistant"; content: string }[];
};

/*
 * Voice-call contact details are pulled from speech by a model, so they are
 * checked before they go into a mailto: or tel: link.
 */
const emailSchema = z.email();
const validEmail = (value: string | null) =>
  value && emailSchema.safeParse(value).success ? value : null;
const validPhone = (value: string | null) =>
  value && /^\+?[\d\s().-]{5,30}$/.test(value) ? value : null;

/** Stored transcript → spoken turns only (tolerates unexpected shapes). */
function toTranscript(raw: unknown): InboxDetail["transcript"] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((turn) => {
    const { role, content } = (turn ?? {}) as Record<string, unknown>;
    return (role === "user" || role === "assistant") &&
      typeof content === "string"
      ? [{ role, content }]
      : [];
  });
}

export async function getInboxDetail({
  source,
  id,
}: InboxItemRef): Promise<InboxDetail | null> {
  await assertOwner();
  await connection();
  const account = { name: Users.name, email: Users.email, image: Users.image };

  if (source === "message") {
    const [row] = await db
      .select({ concern: Concerns, account })
      .from(Concerns)
      .innerJoin(Users, eq(Users.id, Concerns.userId))
      .where(eq(Concerns.id, id))
      .limit(1);
    if (!row) return null;
    const { concern } = row;
    return {
      source,
      id: concern.id,
      name: concern.name,
      image: row.account.image,
      title: concern.subject,
      topicLabel: topicLabel(concern.topic),
      status: concern.status,
      createdAt: concern.createdAt,
      body: concern.message,
      email: { address: concern.email, from: "form" },
      phone: null,
      account: { name: row.account.name, email: row.account.email },
      transcript: [],
    };
  }

  const [row] = await db
    .select({ call: ContactInquiries, status: voiceStatus, account })
    .from(ContactInquiries)
    .leftJoin(Users, eq(Users.id, ContactInquiries.userId))
    .where(eq(ContactInquiries.id, id))
    .limit(1);
  if (!row) return null;
  const { call } = row;
  const owner = row.account?.email ? row.account : null;
  const spoken = validEmail(call.email);

  return {
    source,
    id: call.id,
    name: call.visitorName || owner?.name || "Guest",
    image: owner?.image ?? null,
    title: call.purpose || "Voice call",
    topicLabel: "Voice call",
    status: row.status,
    createdAt: call.createdAt,
    body: call.summary ?? "",
    email: spoken
      ? { address: spoken, from: "call" }
      : owner
        ? { address: owner.email, from: "account" }
        : null,
    phone: validPhone(call.phoneNumber),
    account: owner ? { name: owner.name, email: owner.email } : null,
    transcript: toTranscript(call.rawTranscript),
  };
}
