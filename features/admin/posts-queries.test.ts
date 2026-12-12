import { afterAll, describe, expect, it, vi } from "vitest";
import { Comments, Likes, ProjectShares, ProjectViews } from "@/db/schema";
import { closePool, withRollback } from "@/test/db";
import { seed } from "@/test/fixtures";
import { getAdminOverview } from "./queries";
import {
  getPostAnalytics,
  getPostsAnalytics,
  sortPosts,
  type PostAnalyticsRow,
} from "./posts-queries";

/*
 * The posts list against the real database, inside a rolled-back
 * transaction. The owner check and request-time marker only make sense in
 * a Next request, so they're stubbed.
 */
vi.mock("./guard", () => ({ assertOwner: async () => ({}) }));
vi.mock("next/server", () => ({ connection: async () => {} }));

afterAll(() => closePool());

type Tx = Parameters<Parameters<typeof withRollback>[0]>[0];

/** The app's HTTP client has db.batch; the test transaction runs them in turn. */
function allowBatch(tx: Tx) {
  Object.assign(tx, {
    batch: (queries: PromiseLike<unknown>[]) => Promise.all(queries),
  });
}

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);

describe("posts analytics", () => {
  it("splits reactions, comments, replies and shares by window", () =>
    withRollback(async (tx) => {
      const { project, other, users } = await seed(tx);
      const { alice, bob } = users;
      const projectId = project.id;

      await tx.insert(Likes).values([
        { projectId, userId: alice.id, type: "love" },
        // 10 days ago: the window before a 7-day range
        { projectId, userId: bob.id, type: "like", createdAt: daysAgo(10) },
      ]);
      const [first] = await tx
        .insert(Comments)
        .values({ projectId, userId: alice.id, content: "hi" })
        .returning({ id: Comments.id });
      await tx.insert(Comments).values([
        {
          projectId,
          userId: bob.id,
          parentId: first.id,
          content: "reply",
          hiddenAt: new Date(),
        },
        // Old: only in the all-time column
        {
          projectId,
          userId: bob.id,
          content: "old",
          createdAt: daysAgo(40),
        },
      ]);
      await tx.insert(ProjectShares).values([
        { projectId, userId: bob.id, channel: "copy" },
        { projectId, channel: "x" }, // anonymous still counts
        { projectId, channel: "x", createdAt: daysAgo(40) },
      ]);
      await tx.insert(ProjectViews).values([
        { projectId, userId: alice.id },
        { projectId }, // anonymous view
        { projectId, createdAt: daysAgo(10) }, // previous window
        { projectId, createdAt: daysAgo(40) }, // older than window
      ]);

      const { posts } = await getPostsAnalytics(7, "engagement");
      const row = posts.find((p) => p.id === projectId)!;
      expect(row.impressions).toEqual({ current: 2, previous: 1, total: 4 });
      expect(row.reactions).toEqual({ current: 1, previous: 1, total: 2 });
      expect(row.comments).toEqual({ current: 1, previous: 0, total: 2 });
      expect(row.replies).toEqual({ current: 1, previous: 0, total: 1 });
      expect(row.shares).toEqual({ current: 2, previous: 0, total: 3 });
      expect(row.hidden).toBe(1);
      expect(row.windowTotal).toBe(5);
      expect(row.windowPrevious).toBe(1);
      expect(row.allTime).toBe(8);
      expect(row.lastActivity!.getTime()).toBeGreaterThan(daysAgo(1).getTime());

      // A project nobody touched still appears, with zeros
      const quiet = posts.find((p) => p.id === other.id)!;
      expect(quiet.allTime).toBe(0);
      expect(quiet.lastActivity).toBeNull();
      expect(quiet.impressions).toEqual({ current: 0, previous: 0, total: 0 });
      expect(quiet.reactions).toEqual({ current: 0, previous: 0, total: 0 });
    }));

  it("adds up to the overview's totals", () =>
    withRollback(async (tx) => {
      allowBatch(tx);
      const { project, users } = await seed(tx);
      await tx
        .insert(Likes)
        .values({ projectId: project.id, userId: users.alice.id });
      await tx
        .insert(Comments)
        .values({ projectId: project.id, userId: users.bob.id, content: "x" });
      await tx
        .insert(ProjectShares)
        .values({ projectId: project.id, channel: "copy" });

      const [overview, { posts }] = await Promise.all([
        getAdminOverview(30),
        getPostsAnalytics(30, "engagement"),
      ]);
      const sum = (pick: (p: PostAnalyticsRow) => number) =>
        posts.reduce((n, p) => n + pick(p), 0);
      expect(sum((p) => p.reactions.current)).toBe(
        overview.totals.reactions.current,
      );
      expect(sum((p) => p.reactions.previous)).toBe(
        overview.totals.reactions.previous,
      );
      expect(sum((p) => p.comments.current + p.replies.current)).toBe(
        overview.totals.comments.current,
      );
      expect(sum((p) => p.shares.current)).toBe(overview.totals.shares.current);
      expect(sum((p) => p.shares.total)).toBe(overview.totals.shares.total);
    }));
});

describe("one post's analytics", () => {
  it("has totals, daily series, breakdowns and top engagers", () =>
    withRollback(async (tx) => {
      allowBatch(tx);
      const { project, users } = await seed(tx);
      const { alice, bob } = users;
      const projectId = project.id;

      await tx.insert(Likes).values([
        { projectId, userId: alice.id, type: "funny" },
        // Bob reacted in the window before: counted there, not as engagement now
        { projectId, userId: bob.id, type: "like", createdAt: daysAgo(10) },
      ]);
      const [comment] = await tx
        .insert(Comments)
        .values({ projectId, userId: alice.id, content: "hi" })
        .returning({ id: Comments.id });
      await tx.insert(Comments).values([
        { projectId, userId: bob.id, parentId: comment.id, content: "re" },
        { projectId, userId: alice.id, parentId: comment.id, content: "re" },
      ]);
      await tx.insert(ProjectShares).values([
        { projectId, userId: bob.id, channel: "copy" },
        { projectId, channel: "x" }, // anonymous
        {
          projectId,
          userId: bob.id,
          channel: "linkedin",
          createdAt: daysAgo(40),
        },
      ]);
      await tx
        .insert(ProjectViews)
        .values([
          { projectId, userId: alice.id },
          { projectId },
          { projectId, createdAt: daysAgo(10) },
          { projectId, createdAt: daysAgo(40) },
        ]);

      const data = (await getPostAnalytics(projectId, 7))!;
      expect(data.project.id).toBe(projectId);
      expect(data.days).toHaveLength(7);
      expect(data.totals).toEqual({
        impressions: { current: 2, previous: 1, total: 4 },
        reactions: { current: 1, previous: 1, total: 2 },
        comments: { current: 1, previous: 0, total: 1 },
        replies: { current: 2, previous: 0, total: 2 },
        shares: { current: 2, previous: 0, total: 3 },
      });
      // Every day of the window, summing to the window's total
      for (const key of [
        "impressions",
        "reactions",
        "comments",
        "replies",
        "shares",
      ] as const) {
        expect(data.daily[key], key).toHaveLength(7);
        expect(
          data.daily[key].reduce((n, v) => n + v, 0),
          key,
        ).toBe(data.totals[key].current);
      }

      expect(data.reactionTypes).toEqual([
        { type: "funny", current: 1, total: 1 },
        { type: "like", current: 0, total: 1 },
      ]);
      const channel = (c: string) => data.channels.find((r) => r.channel === c);
      expect(channel("copy")).toEqual({
        channel: "copy",
        current: 1,
        total: 1,
        signedIn: 1,
      });
      expect(channel("x")).toMatchObject({ current: 1, signedIn: 0 });
      expect(channel("linkedin")).toMatchObject({ current: 0, total: 1 });
      expect(data.channels.at(-1)!.channel).toBe("linkedin");

      expect(data.engagers).toEqual([
        {
          id: alice.id,
          name: "Test alice",
          image: null,
          reaction: "funny",
          comments: 1,
          replies: 1,
          shares: 0,
          total: 3,
        },
        {
          id: bob.id,
          name: "Test bob",
          image: null,
          reaction: null,
          comments: 0,
          replies: 1,
          shares: 1,
          total: 2,
        },
      ]);
    }));

  it("is null for a project that doesn't exist", () =>
    withRollback(async (tx) => {
      allowBatch(tx);
      expect(await getPostAnalytics(crypto.randomUUID(), 30)).toBeNull();
    }));
});

describe("sortPosts", () => {
  const stat = (current: number) => ({ current, previous: 0, total: current });
  const post = (
    id: string,
    over: Partial<PostAnalyticsRow>,
  ): PostAnalyticsRow => ({
    id,
    title: id,
    image: null,
    createdAt: new Date(2026, 0, 1),
    impressions: stat(0),
    reactions: stat(0),
    comments: stat(0),
    replies: stat(0),
    shares: stat(0),
    hidden: 0,
    lastActivity: null,
    windowTotal: 0,
    windowPrevious: 0,
    allTime: 0,
    ...over,
  });

  it("ranks by the chosen column, ties by latest activity", () => {
    const posts = [
      post("a", {
        windowTotal: 3,
        allTime: 10,
        impressions: stat(9),
        reactions: stat(1),
      }),
      post("b", {
        windowTotal: 3,
        allTime: 4,
        impressions: stat(2),
        lastActivity: new Date(2026, 5, 1),
      }),
      post("c", {
        windowTotal: 5,
        allTime: 1,
        impressions: stat(4),
        reactions: stat(5),
      }),
    ];
    const order = (sort: Parameters<typeof sortPosts>[1]) =>
      sortPosts(posts, sort).map((p) => p.id);
    expect(order("engagement")).toEqual(["c", "b", "a"]);
    expect(order("impressions")).toEqual(["a", "c", "b"]);
    expect(order("allTime")).toEqual(["a", "b", "c"]);
    expect(order("reactions")).toEqual(["c", "a", "b"]);
    expect(order("recent")).toEqual(["b", "a", "c"]);
  });
});
