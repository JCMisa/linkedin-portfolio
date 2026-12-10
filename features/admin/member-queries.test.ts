import { afterAll, describe, expect, it, vi } from "vitest";
import {
  Comments,
  Concerns,
  ContactInquiries,
  Likes,
  ProjectShares,
  Projects,
} from "@/db/schema";
import { closePool, withRollback } from "@/test/db";
import { seed } from "@/test/fixtures";
import { memberHref, parseMemberTab } from "./constants";
import {
  readMemberComments,
  readMemberProfile,
  readMemberReactions,
  readMemberShares,
} from "./member-queries";
import { adminMemberActivityQuerySchema } from "./schemas";

/*
 * Member profile identity, counts, and keyset-paginated activity against
 * the real database inside a rolled-back transaction.
 */
vi.mock("./guard", () => ({ assertOwner: async () => ({}) }));
vi.mock("next/server", () => ({ connection: async () => {} }));

afterAll(() => closePool());

const at = (second: number) =>
  new Date(`2099-01-01T00:00:${String(second).padStart(2, "0")}.000Z`);

async function collectAll<T extends { id: string }>(
  fetchPage: (cursor?: string) => Promise<{
    items: T[];
    nextCursor: string | null;
  }>,
) {
  const items: T[] = [];
  let cursor: string | undefined;
  let guard = 0;
  do {
    const page = await fetchPage(cursor);
    items.push(...page.items);
    cursor = page.nextCursor ?? undefined;
  } while (cursor && ++guard < 50);
  expect(guard).toBeLessThan(50);
  return items;
}

describe("member profile queries", () => {
  it("returns null for a missing user", () =>
    withRollback(async () => {
      expect(await readMemberProfile(2_147_483_647, "owner_id")).toBeNull();
    }));

  it("returns identity and totals without leaking Clerk userId", () =>
    withRollback(async (tx) => {
      const { project, other, users } = await seed(tx);
      const { alice, bob, owner } = users;

      const [parent] = await tx
        .insert(Comments)
        .values({
          projectId: project.id,
          userId: alice.id,
          content: "Top-level comment",
          createdAt: at(1),
        })
        .returning();
      await tx.insert(Comments).values([
        {
          projectId: other.id,
          userId: alice.id,
          parentId: parent.id,
          content: "Hidden reply",
          hiddenAt: at(2),
          createdAt: at(2),
        },
        {
          projectId: project.id,
          userId: alice.id,
          content: "",
          gifUrl: "https://media.giphy.com/media/abc/giphy.gif",
          gifId: "abc",
          hiddenAt: at(3),
          createdAt: at(3),
        },
        // Bob's comment must not count toward Alice's totals
        {
          projectId: project.id,
          userId: bob.id,
          content: "Someone else",
          hiddenAt: at(4),
          createdAt: at(4),
        },
      ]);

      await tx.insert(Likes).values([
        { projectId: project.id, userId: alice.id, type: "love" },
        { projectId: other.id, userId: alice.id, type: "celebrate" },
        { projectId: project.id, userId: bob.id, type: "like" },
      ]);

      await tx.insert(ProjectShares).values([
        { projectId: project.id, userId: alice.id, channel: "copy" },
        { projectId: project.id, channel: "x" }, // anonymous share
      ]);

      await tx.insert(Concerns).values({
        userId: alice.id,
        name: alice.name,
        email: alice.email,
        topic: "project",
        subject: "Inquiry",
        message: "Hello",
      });

      await tx.insert(ContactInquiries).values({
        userId: alice.id,
        visitorName: alice.name,
        purpose: "Project",
        rawTranscript: [],
      });

      const aliceProfile = await readMemberProfile(alice.id, owner.userId);
      expect(aliceProfile).not.toBeNull();
      expect(aliceProfile).toMatchObject({
        id: alice.id,
        name: alice.name,
        email: alice.email,
        image: null,
        callsLeft: alice.remainingContactReq,
        isOwner: false,
        comments: 3,
        hiddenComments: 2,
        reactions: 2,
        shares: 1,
        messages: 1,
        calls: 1,
      });
      expect("userId" in aliceProfile!).toBe(false);
      expect("clerkId" in aliceProfile!).toBe(false);
      expect(JSON.stringify(aliceProfile)).not.toContain(alice.userId);

      const ownerProfile = await readMemberProfile(owner.id, owner.userId);
      expect(ownerProfile?.isOwner).toBe(true);
      expect(JSON.stringify(ownerProfile)).not.toContain(owner.userId);
    }));

  it("pages comments, reactions, and shares without gaps or repeats on ties", () =>
    withRollback(async (tx) => {
      const { project, other, run, users } = await seed(tx);
      const { alice, bob } = users;
      const [third] = await tx
        .insert(Projects)
        .values({ title: `${run} third` })
        .returning();

      // Comments: two share the exact same timestamp, one is older
      const [c1] = await tx
        .insert(Comments)
        .values({
          projectId: project.id,
          userId: alice.id,
          content: "First",
          createdAt: at(1),
        })
        .returning();
      const [c2, c3] = await tx
        .insert(Comments)
        .values([
          {
            projectId: other.id,
            userId: alice.id,
            parentId: c1.id,
            content: "Tied A",
            hiddenAt: at(2),
            createdAt: at(2),
          },
          {
            projectId: third.id,
            userId: alice.id,
            content: "Tied B",
            gifUrl: "https://media.giphy.com/media/xyz/giphy.gif",
            gifId: "xyz",
            createdAt: at(2),
          },
        ])
        .returning();
      // Other user's comment must not appear
      await tx.insert(Comments).values({
        projectId: project.id,
        userId: bob.id,
        content: "Bob comment",
        createdAt: at(5),
      });

      const expectedComments = [c2, c3]
        .sort((a, b) => (a.id > b.id ? -1 : 1))
        .concat(c1);
      const pagedComments = await collectAll((cursor) =>
        readMemberComments({ userId: alice.id, cursor, limit: 1 }),
      );
      expect(pagedComments.map((c) => c.id)).toEqual(
        expectedComments.map((c) => c.id),
      );
      expect(pagedComments.find((c) => c.id === c2.id)).toMatchObject({
        isReply: true,
        hidden: true,
        hasGif: false,
        hasImage: false,
        projectId: other.id,
        projectTitle: other.title,
      });
      expect(pagedComments.find((c) => c.id === c3.id)).toMatchObject({
        hasGif: true,
        isReply: false,
        hidden: false,
      });

      // Reactions: two share a timestamp across projects
      const [r1, r2] = await tx
        .insert(Likes)
        .values([
          {
            projectId: project.id,
            userId: alice.id,
            type: "like",
            createdAt: at(4),
          },
          {
            projectId: other.id,
            userId: alice.id,
            type: "insightful",
            createdAt: at(4),
          },
        ])
        .returning();
      const [r3] = await tx
        .insert(Likes)
        .values({
          projectId: third.id,
          userId: alice.id,
          type: "funny",
          createdAt: at(3),
        })
        .returning();

      const expectedReactions = [r1, r2]
        .sort((a, b) => (a.id > b.id ? -1 : 1))
        .concat(r3);
      const pagedReactions = await collectAll((cursor) =>
        readMemberReactions({ userId: alice.id, cursor, limit: 1 }),
      );
      expect(pagedReactions.map((r) => r.id)).toEqual(
        expectedReactions.map((r) => r.id),
      );
      expect(pagedReactions[2]).toMatchObject({
        type: "funny",
        projectId: third.id,
        projectTitle: third.title,
      });

      // Shares: two share a timestamp; anonymous & bob's shares excluded
      const [s1, s2] = await tx
        .insert(ProjectShares)
        .values([
          {
            projectId: project.id,
            userId: alice.id,
            channel: "copy",
            createdAt: at(6),
          },
          {
            projectId: other.id,
            userId: alice.id,
            channel: "linkedin",
            createdAt: at(6),
          },
        ])
        .returning();
      const [s3] = await tx
        .insert(ProjectShares)
        .values({
          projectId: third.id,
          userId: alice.id,
          channel: "email",
          createdAt: at(5),
        })
        .returning();
      await tx.insert(ProjectShares).values([
        { projectId: project.id, channel: "x", createdAt: at(7) },
        {
          projectId: project.id,
          userId: bob.id,
          channel: "copy",
          createdAt: at(7),
        },
      ]);

      const expectedShares = [s1, s2]
        .sort((a, b) => (a.id > b.id ? -1 : 1))
        .concat(s3);
      const pagedShares = await collectAll((cursor) =>
        readMemberShares({ userId: alice.id, cursor, limit: 1 }),
      );
      expect(pagedShares.map((s) => s.id)).toEqual(
        expectedShares.map((s) => s.id),
      );
      expect(pagedShares[2]).toMatchObject({
        channel: "email",
        projectId: third.id,
        projectTitle: third.title,
      });
    }));
});

describe("member profile helpers & query schema", () => {
  const validCursor = `2099-01-01T00:00:00.000000|${crypto.randomUUID()}`;

  it("parses tabs and builds canonical member URLs", () => {
    expect(parseMemberTab(undefined)).toBe("comments");
    expect(parseMemberTab("unknown")).toBe("comments");
    expect(parseMemberTab(["reactions", "shares"])).toBe("reactions");
    expect(memberHref(42)).toBe("/admin/users/42");
    expect(memberHref(42, "comments")).toBe("/admin/users/42");
    expect(memberHref(42, "reactions")).toBe("/admin/users/42?tab=reactions");
    expect(memberHref(42, "shares")).toBe("/admin/users/42?tab=shares");
  });

  it("validates adminMemberActivityQuerySchema strictly", () => {
    expect(
      adminMemberActivityQuerySchema.parse({
        userId: "42",
        tab: "shares",
        cursor: validCursor,
      }),
    ).toEqual({ userId: 42, tab: "shares", cursor: validCursor });

    expect(
      adminMemberActivityQuerySchema.parse({
        userId: "7",
        cursor: validCursor,
      }),
    ).toEqual({ userId: 7, tab: "comments", cursor: validCursor });

    for (const badUserId of [
      "0",
      "-1",
      "1.5",
      "1e2",
      "07",
      "abc",
      "2147483648",
    ]) {
      expect(
        adminMemberActivityQuerySchema.safeParse({
          userId: badUserId,
          tab: "comments",
          cursor: validCursor,
        }).success,
        badUserId,
      ).toBe(false);
    }

    expect(
      adminMemberActivityQuerySchema.safeParse({
        userId: "1",
        tab: "messages",
        cursor: validCursor,
      }).success,
    ).toBe(false);

    expect(
      adminMemberActivityQuerySchema.safeParse({
        userId: "1",
        tab: "comments",
        cursor: "2099-01-01T00:00:00.000000|123",
      }).success,
    ).toBe(false);
  });
});
