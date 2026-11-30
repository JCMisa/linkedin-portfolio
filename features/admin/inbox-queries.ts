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
import { assertOwner } from "./guard";

/*
 * Owner-only reads for /admin/inbox. Contact-form messages (Concerns) and
 * voice calls (ContactInquiries) are merged into one list. Never cached.
 */

const PAGE_SIZE = 100;

/**
 * Voice calls have no status column; it is derived from the two they have.
 * updateInquiryStatus (features/contact/actions.ts) writes the reverse.
 */
const voiceStatus = sql<ConcernStatus>`case
  when coalesce(${ContactInquiries.isReviewed}, false) = false then 'new'
  when coalesce(${ContactInquiries.actionTaken}, 'pending') = 'pending' then 'in_progress'
  else 'resolved'
end`;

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
  /** Per status for the current type filter (ignores the status filter). */
  counts: Record<ConcernStatus | "all", number>;
  truncated: boolean;
};

export async function getInbox({
  status,
  type,
}: Pick<InboxParams, "status" | "type">): Promise<InboxList> {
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

  const [messages, calls, messageCounts, voiceCounts] = await db.batch([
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
      })
      .from(Concerns)
      .innerJoin(Users, eq(Users.id, Concerns.userId))
      .where(
        and(
          messageType,
          status === "all" ? undefined : eq(Concerns.status, status),
        ),
      )
      .orderBy(desc(Concerns.createdAt))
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
      })
      .from(ContactInquiries)
      .leftJoin(Users, eq(Users.id, ContactInquiries.userId))
      .where(
        and(
          voiceType,
          status === "all" ? undefined : sql`(${voiceStatus}) = ${status}`,
        ),
      )
      .orderBy(desc(ContactInquiries.createdAt))
      .limit(PAGE_SIZE + 1),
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

  const items: InboxItem[] = [
    ...messages.map((m) => ({
      source: "message" as const,
      id: m.id,
      name: m.name,
      image: m.image,
      title: m.subject,
      preview: m.message,
      topic: m.topic,
      status: m.status,
      createdAt: m.createdAt,
    })),
    ...calls.map((c) => ({
      source: "voice" as const,
      id: c.id,
      name: c.visitorName || c.accountName || "Guest",
      image: c.image,
      title: c.purpose || "Voice call",
      preview: c.summary ?? "",
      topic: null,
      status: c.status,
      createdAt: c.createdAt,
    })),
  ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  const counts = { all: 0, new: 0, in_progress: 0, resolved: 0 };
  for (const row of [...messageCounts, ...voiceCounts]) {
    counts[row.status] += row.n;
    counts.all += row.n;
  }

  return {
    items: items.slice(0, PAGE_SIZE),
    counts,
    truncated: items.length > PAGE_SIZE,
  };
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
