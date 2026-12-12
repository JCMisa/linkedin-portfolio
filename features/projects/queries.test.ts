import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { Comments, Likes, Projects, ProjectShares, Users } from "@/db/schema";
import { env } from "@/lib/env";
import { closePool, withRollback } from "@/test/db";
import { seed } from "@/test/fixtures";
import {
  insertComment,
  updateCommentHidden,
  upsertCommentReaction,
} from "./lib/comment-writes";
import {
  getCommentRepliesPage,
  getCommentTotal,
  getOtherProjects,
  getPostStats,
  getProjectCommentsPage,
  getProjectsPage,
  queryCommentParticipants,
  queryFeaturedProjects,
  queryProjectsDashboardStats,
  searchProjectsPage,
} from "./queries";

/*
 * Comment reads as each kind of viewer sees them, against the real
 * database inside rolled-back transactions.
 */

const SECRET = "secret text that must not leak";

afterAll(() => closePool());

/** A comment by Alice with replies by Bob (r1) and Alice (r2). */
async function thread(tx: Parameters<Parameters<typeof withRollback>[0]>[0]) {
  const s = await seed(tx);
  const c1 = await insertComment(s.A, {
    projectId: s.project.id,
    content: SECRET,
  });
  const r1 = await insertComment(s.B, {
    projectId: s.project.id,
    parentId: c1.id,
    content: "bob's reply",
  });
  const r2 = await insertComment(s.A, {
    projectId: s.project.id,
    parentId: c1.id,
    content: "alice's reply",
  });
  return { ...s, c1, r1, r2 };
}

describe("hidden comments", () => {
  it("withhold their text from everyone but the owner and the author", () =>
    withRollback(async (tx) => {
      const { project, c1, r1, viewers } = await thread(tx);
      await updateCommentHidden({ commentId: c1.id, hidden: true });
      await updateCommentHidden({ commentId: r1.id, hidden: true });

      const readers = {
        public: { comment: false, reply: false },
        alice: { comment: true, reply: false },
        bob: { comment: false, reply: true },
        owner: { comment: true, reply: true },
      } as const;

      for (const [who, can] of Object.entries(readers)) {
        const viewer = viewers[who as keyof typeof viewers];
        const page = await getProjectCommentsPage(
          project.id,
          undefined,
          viewer,
        );
        const comment = page.items.find((c) => c.id === c1.id)!;
        expect(comment.hidden, who).toBe(true);
        if (can.comment) {
          expect(comment.content, who).toBe(SECRET);
        } else {
          expect(comment.content, who).toBeNull();
          // Not anywhere in the response, in any field
          expect(JSON.stringify(page), who).not.toContain(SECRET);
        }

        const replies = await getCommentRepliesPage(c1.id, undefined, viewer);
        const reply = replies.items.find((r) => r.id === r1.id)!;
        expect(reply.content, who).toBe(can.reply ? "bob's reply" : null);
      }
    }));

  it("leave the totals for non-owners, and the feed's activity line", () =>
    withRollback(async (tx) => {
      const { run, project, c1, r2, viewers } = await thread(tx);
      await updateCommentHidden({ commentId: c1.id, hidden: true });
      await updateCommentHidden({ commentId: r2.id, hidden: true });

      expect(await getCommentTotal(project.id, null)).toBe(1);
      expect(await getCommentTotal(project.id, viewers.bob)).toBe(1);
      expect(await getCommentTotal(project.id, viewers.owner)).toBe(3);

      const feed = async (viewer: typeof viewers.owner | null) =>
        (await getProjectsPage({ q: run, limit: 5 }, viewer)).items.find(
          (p) => p.id === project.id,
        )!;
      const publicPost = await feed(null);
      expect(publicPost.commentsCount).toBe(1);
      // Bob's reply is the newest comment still showing
      expect(publicPost.activity).toMatchObject({
        kind: "reply",
        name: "Test bob",
      });
      expect((await feed(viewers.owner)).commentsCount).toBe(3);
    }));
});

describe("feed activity", () => {
  it("is the newest event by a visitor: not the owner's, not anonymous", () =>
    withRollback(async (tx) => {
      const { run, project, users } = await seed(tx);
      // The site owner is recognised by their Clerk id
      const ownerRow = eq(Users.userId, env.OWNER_CLERK_USER_ID);
      await tx
        .insert(Users)
        .values({
          userId: env.OWNER_CLERK_USER_ID,
          name: "Test site owner",
          email: `${run}-site-owner@example.invalid`,
        })
        .onConflictDoNothing();
      const [owner] = await tx.select().from(Users).where(ownerRow);

      const activity = async () =>
        (await getProjectsPage({ q: run, limit: 5 }, null)).items.find(
          (p) => p.id === project.id,
        )!.activity;
      const at = (seconds: number) => new Date(Date.now() + seconds * 1000);
      const projectId = project.id;

      expect(await activity()).toBeNull();

      await tx.insert(Likes).values({
        projectId,
        userId: users.alice.id,
        type: "celebrate",
        createdAt: at(1),
      });
      expect(await activity()).toEqual({
        kind: "reaction",
        reaction: "celebrate",
        name: "Test alice",
        image: null,
      });

      // Newer, but from the owner or nobody in particular
      await tx.insert(Comments).values({
        projectId,
        userId: owner.id,
        content: "x",
        createdAt: at(2),
      });
      await tx
        .insert(ProjectShares)
        .values({ projectId, channel: "copy", createdAt: at(3) });
      expect(await activity()).toMatchObject({ name: "Test alice" });

      await tx.insert(ProjectShares).values({
        projectId,
        userId: users.bob.id,
        channel: "copy",
        createdAt: at(4),
      });
      expect(await activity()).toMatchObject({
        kind: "share",
        reaction: null,
        name: "Test bob",
      });

      await tx.insert(Comments).values({
        projectId,
        userId: users.alice.id,
        content: "newest",
        createdAt: at(5),
      });
      expect(await activity()).toMatchObject({
        kind: "comment",
        name: "Test alice",
      });
    }));
});

describe("threads", () => {
  it("carry the reply count, newest reply and the viewer's reaction", () =>
    withRollback(async (tx) => {
      const { project, A, B, c1, r2, viewers } = await thread(tx);
      await upsertCommentReaction(A, { commentId: c1.id, type: "like" });
      await upsertCommentReaction(B, { commentId: c1.id, type: "love" });

      const page = await getProjectCommentsPage(
        project.id,
        undefined,
        viewers.alice,
      );
      expect(page.items).toHaveLength(1);
      const [comment] = page.items;
      expect(comment.replyCount).toBe(2);
      expect(comment.lastReply?.id).toBe(r2.id);
      expect(comment.reactionsCount).toBe(2);
      expect(comment.myReaction).toBe("like");
      expect(comment.author).toMatchObject({
        name: "Test alice",
        headline: null,
        isOwner: false,
      });

      const asPublic = await getProjectCommentsPage(
        project.id,
        undefined,
        null,
      );
      expect(asPublic.items[0].myReaction).toBeNull();
    }));

  it("never expose Clerk ids or emails", () =>
    withRollback(async (tx) => {
      const { run, project, c1, viewers } = await thread(tx);
      const json = JSON.stringify([
        await getProjectCommentsPage(project.id, undefined, viewers.owner),
        await getCommentRepliesPage(c1.id, undefined, viewers.owner),
      ]);
      expect(json).not.toContain(`${run}_`);
      expect(json).not.toContain("@example.invalid");
    }));
});

describe("paging", () => {
  it("returns every top-level comment once, newest first, ties included", () =>
    withRollback(async (tx) => {
      const { project, B, c1 } = await thread(tx);
      const same = new Date(Date.now() + 1000);
      const extra = await tx
        .insert(Comments)
        .values(
          [1, 2, 3].map((n) => ({
            projectId: project.id,
            userId: B.id,
            content: `same time ${n}`,
            createdAt: same,
          })),
        )
        .returning({ id: Comments.id });

      const seen: string[] = [];
      let cursor: string | undefined;
      do {
        const page = await getProjectCommentsPage(
          project.id,
          cursor,
          null,
          1,
          "recent",
        );
        expect(page.items.length).toBeLessThanOrEqual(1);
        seen.push(...page.items.map((c) => c.id));
        cursor = page.nextCursor ?? undefined;
      } while (cursor && seen.length < 20);

      const tied = extra
        .map((e) => e.id)
        .sort()
        .reverse();
      expect(seen).toEqual([...tied, c1.id]);
    }));

  it("ranks most relevant by reactions, replies, and recency, and pages without repeats", () =>
    withRollback(async (tx) => {
      const { project, users, A, B } = await seed(tx);
      await tx
        .update(Users)
        .set({ headline: "Staff engineer" })
        .where(eq(Users.id, users.alice.id));

      const base = new Date("2026-12-01T00:00:00.000Z").getTime();
      const at = (seconds: number) => new Date(base + seconds * 1000);

      const [oldestPopular, middleReacted, newestPlainA, newestPlainB] =
        await tx
          .insert(Comments)
          .values([
            {
              projectId: project.id,
              userId: users.alice.id,
              content: "oldest with reply and reaction",
              createdAt: at(10),
            },
            {
              projectId: project.id,
              userId: users.bob.id,
              content: "middle with reaction",
              createdAt: at(20),
            },
            {
              projectId: project.id,
              userId: users.bob.id,
              content: "newest plain A",
              createdAt: at(30),
            },
            {
              projectId: project.id,
              userId: users.alice.id,
              content: "newest plain B",
              createdAt: at(30),
            },
          ])
          .returning({ id: Comments.id });

      await tx.insert(Comments).values({
        projectId: project.id,
        userId: users.bob.id,
        parentId: oldestPopular.id,
        content: "reply boosting relevance",
        createdAt: at(40),
      });
      await upsertCommentReaction(A, {
        commentId: oldestPopular.id,
        type: "like",
      });
      await upsertCommentReaction(B, {
        commentId: middleReacted.id,
        type: "insightful",
      });

      const relevantIds: string[] = [];
      let cursor: string | undefined;
      do {
        const page = await getProjectCommentsPage(
          project.id,
          cursor,
          null,
          1,
          "relevant",
        );
        expect(page.items.length).toBeLessThanOrEqual(1);
        relevantIds.push(...page.items.map((c) => c.id));
        if (page.items[0]?.id === oldestPopular.id) {
          expect(page.items[0].author.headline).toBe("Staff engineer");
        }
        cursor = page.nextCursor ?? undefined;
      } while (cursor && relevantIds.length < 20);

      const tiedNewest = [newestPlainA.id, newestPlainB.id].sort().reverse();
      expect(relevantIds).toEqual([
        oldestPopular.id,
        middleReacted.id,
        ...tiedNewest,
      ]);

      const recentPage = await getProjectCommentsPage(
        project.id,
        undefined,
        null,
        10,
        "recent",
      );
      expect(recentPage.items.map((c) => c.id)).toEqual([
        ...tiedNewest,
        middleReacted.id,
        oldestPopular.id,
      ]);
    }));

  it("returns every reply once, oldest first", () =>
    withRollback(async (tx) => {
      const { c1, r1, r2 } = await thread(tx);
      const seen: string[] = [];
      let cursor: string | undefined;
      do {
        const page = await getCommentRepliesPage(c1.id, cursor, null, 1);
        seen.push(...page.items.map((r) => r.id));
        cursor = page.nextCursor ?? undefined;
      } while (cursor && seen.length < 20);
      expect(seen).toEqual([r1.id, r2.id]);
    }));
});

describe("public post stats", () => {
  it("count this post only, leaving hidden comments and replies out", () =>
    withRollback(async (tx) => {
      const { project, other, users, A, c1, r1 } = await thread(tx);
      await insertComment(A, { projectId: project.id, content: "second" });
      await insertComment(A, { projectId: other.id, content: "elsewhere" });
      await tx.insert(Likes).values([
        { projectId: project.id, userId: users.alice.id, type: "love" },
        { projectId: project.id, userId: users.bob.id, type: "love" },
        { projectId: project.id, userId: users.owner.id, type: "like" },
        { projectId: other.id, userId: users.bob.id, type: "like" },
      ]);
      await tx.insert(ProjectShares).values([
        { projectId: project.id, channel: "copy" },
        { projectId: project.id, userId: users.bob.id, channel: "linkedin" },
        { projectId: other.id, channel: "copy" },
      ]);

      expect(await getPostStats(project.id)).toEqual({
        reactionTypes: [
          { type: "love", count: 2 },
          { type: "like", count: 1 },
        ],
        reactions: 3,
        comments: 2,
        replies: 2,
        shares: 2,
      });

      // A hidden comment drops out; its visible replies still count
      await updateCommentHidden({ commentId: c1.id, hidden: true });
      await updateCommentHidden({ commentId: r1.id, hidden: true });
      expect(await getPostStats(project.id)).toMatchObject({
        comments: 1,
        replies: 1,
      });
    }));
});

describe("other projects", () => {
  it("leave out the current one and count only what visitors see", () =>
    withRollback(async (tx) => {
      const { project, other, users, A } = await thread(tx);
      const hidden = await insertComment(A, {
        projectId: other.id,
        content: "to hide",
      });
      await insertComment(A, { projectId: other.id, content: "shown" });
      await updateCommentHidden({ commentId: hidden.id, hidden: true });
      await tx
        .insert(Likes)
        .values({ projectId: other.id, userId: users.bob.id, type: "like" });

      // Both test projects are the newest rows
      const list = await getOtherProjects(project.id, 4);
      expect(list.length).toBeLessThanOrEqual(4);
      expect(list.map((p) => p.id)).not.toContain(project.id);
      expect(list[0]).toMatchObject({
        id: other.id,
        reactionsCount: 1,
        commentsCount: 1,
      });
    }));
});

describe("projects grid search and dashboard stats", () => {
  it("returns public engagement counts per project, excluding hidden comments", () =>
    withRollback(async (tx) => {
      const { run, project, users, A } = await seed(tx);
      const hidden = await insertComment(A, {
        projectId: project.id,
        content: "hidden comment",
      });
      await insertComment(A, { projectId: project.id, content: "visible" });
      await updateCommentHidden({ commentId: hidden.id, hidden: true });
      await tx.insert(Likes).values([
        { projectId: project.id, userId: users.alice.id, type: "like" },
        { projectId: project.id, userId: users.bob.id, type: "celebrate" },
      ]);
      await tx
        .insert(ProjectShares)
        .values({ projectId: project.id, channel: "copy" });

      const page = await searchProjectsPage({ q: run, limit: 8 });
      const row = page.items.find((item) => item.id === project.id);
      expect(row).toMatchObject({
        id: project.id,
        reactionsCount: 2,
        commentsCount: 1,
        sharesCount: 1,
      });
    }));

  it("aggregates dashboard KPIs without counting hidden comments", () =>
    withRollback(async (tx) => {
      const before = await queryProjectsDashboardStats();
      const { project, users, A } = await seed(tx);
      const hidden = await insertComment(A, {
        projectId: project.id,
        content: "hidden",
      });
      await insertComment(A, { projectId: project.id, content: "visible" });
      await updateCommentHidden({ commentId: hidden.id, hidden: true });
      await tx.insert(Likes).values({
        projectId: project.id,
        userId: users.alice.id,
        type: "like",
      });
      await tx
        .insert(ProjectShares)
        .values({ projectId: project.id, channel: "linkedin" });

      const after = await queryProjectsDashboardStats();
      expect(after.kpis.projects).toBe(before.kpis.projects + 2);
      expect(after.kpis.reactions).toBe(before.kpis.reactions + 1);
      expect(after.kpis.comments).toBe(before.kpis.comments + 1);
      expect(after.kpis.shares).toBe(before.kpis.shares + 1);
    }));
});

describe("featured projects", () => {
  it("returns only featured rows newest first and respects limit", () =>
    withRollback(async (tx) => {
      const { run, other } = await seed(tx);
      const t1 = new Date(Date.now() + 60_000);
      const t2 = new Date(Date.now() + 120_000);
      const [olderFeatured, newerFeatured] = await tx
        .insert(Projects)
        .values([
          { title: `${run} feat older`, featured: true, createdAt: t1 },
          { title: `${run} feat newer`, featured: true, createdAt: t2 },
        ])
        .returning();

      const featured = await queryFeaturedProjects(10);
      expect(featured.every((p) => p.featured === true)).toBe(true);
      expect(featured.map((p) => p.id).slice(0, 2)).toEqual([
        newerFeatured.id,
        olderFeatured.id,
      ]);
      expect(featured.map((p) => p.id)).not.toContain(other.id);

      const limited = await queryFeaturedProjects(1);
      expect(limited).toHaveLength(1);
      expect(limited[0].id).toBe(newerFeatured.id);
    }));
});

describe("comment participants and mentions", () => {
  it("lists visible commenters on the project without exposing private fields, and withholds hidden comment mentions", () =>
    withRollback(async (tx) => {
      const { run, project, other, A, B, O, users, viewers } = await seed(tx);
      await tx
        .update(Users)
        .set({ headline: "Product designer" })
        .where(eq(Users.id, users.alice.id));

      const aliceComment = await insertComment(A, {
        projectId: project.id,
        content: "first comment",
      });
      const hiddenOwner = await insertComment(O, {
        projectId: project.id,
        content: "hidden owner comment",
      });
      await updateCommentHidden({ commentId: hiddenOwner.id, hidden: true });
      await insertComment(O, {
        projectId: other.id,
        content: "comment on another project",
      });
      const bobReply = await insertComment(B, {
        projectId: project.id,
        parentId: aliceComment.id,
        content: "Hey @Test alice!",
        mentionUserIds: [users.alice.id],
      });

      const participants = await queryCommentParticipants(project.id);
      const testParticipants = participants.filter((p) =>
        p.name.startsWith("Test "),
      );
      expect(testParticipants).toEqual([
        {
          id: users.alice.id,
          name: "Test alice",
          image: null,
          headline: "Product designer",
          isOwner: false,
        },
        {
          id: users.bob.id,
          name: "Test bob",
          image: null,
          headline: null,
          isOwner: false,
        },
      ]);
      expect(JSON.stringify(participants)).not.toContain(`${run}_`);
      expect(JSON.stringify(participants)).not.toContain("@example.invalid");

      // Once Bob's only comment on this project is hidden, he leaves participants
      // and his hidden reply's mentions are withheld from other viewers.
      await updateCommentHidden({ commentId: bobReply.id, hidden: true });
      const afterHide = (await queryCommentParticipants(project.id)).filter(
        (p) => p.name.startsWith("Test "),
      );
      expect(afterHide.map((p) => p.id)).toEqual([users.alice.id]);

      const publicReplies = await getCommentRepliesPage(
        aliceComment.id,
        undefined,
        null,
      );
      expect(publicReplies.items[0].mentions).toEqual([]);
      const bobReplies = await getCommentRepliesPage(
        aliceComment.id,
        undefined,
        viewers.bob,
      );
      expect(bobReplies.items[0].mentions).toEqual(["Test alice"]);
    }));
});
