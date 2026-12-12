import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it, vi } from "vitest";
import {
  CommentMentions,
  CommentReactions,
  Comments,
  Likes,
  NotificationReads,
  Users,
} from "@/db/schema";
import { closePool, withRollback } from "@/test/db";
import { seed } from "@/test/fixtures";
import { NOTIFICATIONS_LIMIT } from "./constants";
import {
  saveAllNotificationsRead,
  saveNotificationRead,
} from "./lib/notification-writes";
import { readNotifications } from "./queries";

/*
 * Both bells against the real database, inside a rolled-back transaction.
 * Test rows are dated in 2099 so they come before any real row.
 */
vi.mock("@/features/admin/guard", () => ({ assertOwner: async () => ({}) }));
vi.mock("next/server", () => ({ connection: async () => {} }));

afterAll(() => closePool());

type Tx = Parameters<Parameters<typeof withRollback>[0]>[0];

const at = (second: number) =>
  new Date(`2099-01-01T00:00:${String(second).padStart(2, "0")}.000Z`);

/** Alice comments, Bob replies to it, the owner answers each of them. */
async function seedThread(tx: Tx) {
  const fixture = await seed(tx);
  const { project, users } = fixture;
  const { alice, bob, owner } = users;
  const add = async (
    userId: number,
    second: number,
    values: Partial<typeof Comments.$inferInsert> = {},
  ) => {
    const [row] = await tx
      .insert(Comments)
      .values({
        projectId: project.id,
        userId,
        content: `comment at ${second}`,
        createdAt: at(second),
        ...values,
      })
      .returning();
    return row;
  };
  const top = await add(alice.id, 1);
  const parentId = top.id;
  const bobs = await add(bob.id, 2, { parentId, replyToId: top.id });
  const toAlice = await add(owner.id, 3, { parentId, replyToId: top.id });
  const toBob = await add(owner.id, 4, { parentId, replyToId: bobs.id });
  // From before replyToId existed: counts for the top-level comment's author
  const old = await add(owner.id, 5, { parentId });
  await add(owner.id, 6, { parentId, replyToId: top.id, hiddenAt: at(6) });
  // Not replies to Alice: another visitor's, and the owner's own comment
  await add(bob.id, 7, { parentId, replyToId: top.id });
  await add(owner.id, 8);
  return { ...fixture, top, toAlice, toBob, old };
}

const ids = (items: { id: string }[]) => items.map((item) => item.id);

describe("a visitor's notifications", () => {
  it("are the owner's visible replies to them, newest first", () =>
    withRollback(async (tx) => {
      const { project, users, toAlice, toBob, old } = await seedThread(tx);
      const ownerId = users.owner.userId;

      const alices = await readNotifications(users.alice, ownerId);
      expect(ids(alices.items)).toEqual([
        `reply-${old.id}`,
        `reply-${toAlice.id}`,
      ]);
      expect(alices.items[0]).toMatchObject({
        who: users.owner.name,
        text: `replied to your comment on ${project.title}`,
        quote: "comment at 5",
        href: `/projects/${project.id}?comment=${old.id}`,
        hidden: false,
        at: at(5).toISOString(),
      });
      expect(alices.unread).toBe(2);

      const bobs = await readNotifications(users.bob, ownerId);
      expect(ids(bobs.items)).toEqual([`reply-${toBob.id}`]);
    }));

  it("are unread only when newer than the last look", () =>
    withRollback(async (tx) => {
      const { users } = await seedThread(tx);
      await tx
        .update(Users)
        .set({ notificationsSeenAt: at(3) })
        .where(eq(Users.id, users.alice.id));
      const [alice] = await tx
        .select()
        .from(Users)
        .where(eq(Users.id, users.alice.id));

      const { items, unread } = await readNotifications(
        alice,
        users.owner.userId,
      );
      expect(items.map((item) => item.unread)).toEqual([true, false]);
      expect(unread).toBe(1);
    }));

  it("includes owner comment reactions and non-self mentions, deduplicating reply+mention", () =>
    withRollback(async (tx) => {
      const { project, users, top, toAlice, toBob } = await seedThread(tx);
      const { alice, bob, owner } = users;

      // 1. Owner loves Alice's top comment (Bob's reaction should NOT notify Alice)
      const [ownerReaction] = await tx
        .insert(CommentReactions)
        .values([
          {
            commentId: top.id,
            userId: owner.id,
            type: "love",
            createdAt: at(10),
          },
          {
            commentId: top.id,
            userId: bob.id,
            type: "like",
            createdAt: at(11),
          },
        ])
        .returning();

      // 2. Bob mentions Alice in a visible comment (and hidden / self mentions stay out)
      const [bobMention] = await tx
        .insert(Comments)
        .values([
          {
            projectId: project.id,
            userId: bob.id,
            content: "Hey @Test alice check this",
            createdAt: at(12),
          },
          {
            projectId: project.id,
            userId: bob.id,
            content: "Hidden @Test alice mention",
            createdAt: at(13),
            hiddenAt: at(13),
          },
          {
            projectId: project.id,
            userId: alice.id,
            content: "Self @Test alice",
            createdAt: at(14),
          },
        ])
        .returning();

      // 3. Owner replies to Alice (toAlice) AND mentions Alice -> deduplicated into reply-${toAlice.id}.
      //    Owner replies to Bob (toBob) AND mentions Alice -> shows as mention-${toBob.id}.
      const hiddenMention = await tx
        .select({ id: Comments.id })
        .from(Comments)
        .where(eq(Comments.createdAt, at(13)));
      const selfMention = await tx
        .select({ id: Comments.id })
        .from(Comments)
        .where(eq(Comments.createdAt, at(14)));

      await tx.insert(CommentMentions).values([
        { commentId: bobMention.id, mentionedUserId: alice.id },
        { commentId: hiddenMention[0].id, mentionedUserId: alice.id },
        { commentId: selfMention[0].id, mentionedUserId: alice.id },
        { commentId: toAlice.id, mentionedUserId: alice.id },
        { commentId: toBob.id, mentionedUserId: alice.id },
      ]);

      const alices = await readNotifications(alice, owner.userId);
      expect(ids(alices.items)).toEqual([
        `mention-${bobMention.id}`,
        `comment_reaction-${ownerReaction.id}`,
        expect.stringMatching(/^reply-/),
        `mention-${toBob.id}`,
        `reply-${toAlice.id}`,
      ]);
      expect(alices.items[0]).toMatchObject({
        kind: "mention",
        who: bob.name,
        text: `mentioned you in a comment on ${project.title}`,
        href: `/projects/${project.id}?comment=${bobMention.id}`,
      });
      expect(alices.items[1]).toMatchObject({
        kind: "comment_reaction",
        who: owner.name,
        text: `loves your comment on ${project.title}`,
        quote: "comment at 1",
        href: `/projects/${project.id}?comment=${top.id}`,
      });
    }));

  it("supports single-item reads and clearing them on Mark all read", () =>
    withRollback(async (tx) => {
      const { users, toAlice, old } = await seedThread(tx);
      const { alice, owner } = users;

      // Mark only the newer reply read; the older reply stays unread
      await saveNotificationRead(alice.id, `reply-${old.id}`);
      await saveNotificationRead(alice.id, `reply-${old.id}`); // idempotent

      const afterSingle = await readNotifications(alice, owner.userId);
      expect(
        afterSingle.items.map((item) => ({
          id: item.id,
          unread: item.unread,
        })),
      ).toEqual([
        { id: `reply-${old.id}`, unread: false },
        { id: `reply-${toAlice.id}`, unread: true },
      ]);
      expect(afterSingle.unread).toBe(1);

      // Mark all read updates notificationsSeenAt and clears NotificationReads
      await saveAllNotificationsRead(alice.id);
      const [updatedAlice] = await tx
        .select()
        .from(Users)
        .where(eq(Users.id, alice.id));
      expect(updatedAlice.notificationsSeenAt).not.toBeNull();
      const remainingReads = await tx
        .select()
        .from(NotificationReads)
        .where(eq(NotificationReads.userId, alice.id));
      expect(remainingReads).toHaveLength(0);

      const afterAll = await readNotifications(
        { ...updatedAlice, notificationsSeenAt: at(10) },
        owner.userId,
      );
      expect(afterAll.unread).toBe(0);
      expect(afterAll.items.every((item) => !item.unread)).toBe(true);
    }));
});

describe("the owner's notifications", () => {
  it("are the newest visitor activity, never their own", () =>
    withRollback(async (tx) => {
      const { project, users } = await seedThread(tx);
      const { alice, owner } = users;
      await tx.insert(Likes).values([
        { projectId: project.id, userId: alice.id, createdAt: at(30) },
        { projectId: project.id, userId: owner.id, createdAt: at(31) },
      ]);

      const { items, unread } = await readNotifications(
        { ...owner, notificationsSeenAt: at(5) },
        owner.userId,
      );
      expect(items.length).toBeLessThanOrEqual(NOTIFICATIONS_LIMIT);
      expect(items[0]).toMatchObject({
        kind: "reaction",
        who: alice.name,
        href: `/admin/posts/${project.id}`,
        unread: true,
      });
      expect(items.every((item) => item.who !== owner.name)).toBe(true);
      // Newer than second 5: Alice's reaction and Bob's reply at 7
      expect(unread).toBe(2);
    }));
});
