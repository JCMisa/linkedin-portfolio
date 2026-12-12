import { eq, inArray } from "drizzle-orm";
import { afterAll, describe, expect, it, vi } from "vitest";
import { Comments } from "@/db/schema";
import {
  insertComment,
  updateCommentHidden,
} from "@/features/projects/lib/comment-writes";
import { closePool, withRollback } from "@/test/db";
import { seed } from "@/test/fixtures";
import { getAdminBadges } from "./queries";
import { getHiddenCommentCount, getHiddenComments } from "./posts-queries";
import { getRecentComments } from "./users-queries";

/*
 * The hidden comments list, its count and the nav badge, against the real
 * database inside a rolled-back transaction. The owner check and
 * request-time marker only make sense in a Next request, so they're stubbed.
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

/** Alice's comment with Bob's reply, a second comment, and one never hidden. */
async function setup(tx: Tx) {
  const s = await seed(tx);
  const first = await insertComment(s.A, {
    projectId: s.project.id,
    content: "alice, hidden first",
  });
  const reply = await insertComment(s.B, {
    projectId: s.project.id,
    parentId: first.id,
    content: "bob's reply, hidden second",
  });
  const visible = await insertComment(s.B, {
    projectId: s.project.id,
    content: "never hidden",
  });
  return { ...s, first, reply, visible };
}

describe("hidden comments", () => {
  it("lists only hidden ones, most recently hidden first, with their text", () =>
    withRollback(async (tx) => {
      const { project, first, reply, visible } = await setup(tx);
      // Explicit times: updateCommentHidden stamps now(), which is the same
      // instant for every statement of this test's one transaction
      const hide = (id: string, minutesAgo: number) =>
        tx
          .update(Comments)
          .set({ hiddenAt: new Date(Date.now() - minutesAgo * 60_000) })
          .where(eq(Comments.id, id));
      await hide(first.id, 10);
      await hide(reply.id, 5);

      const { items, total } = await getHiddenComments({});
      const mine = items.filter((c) => c.projectId === project.id);
      expect(mine.map((c) => c.id)).toEqual([reply.id, first.id]);
      expect(mine.map((c) => c.id)).not.toContain(visible.id);
      expect(mine[0]).toMatchObject({
        content: "bob's reply, hidden second",
        isReply: true,
        name: "Test bob",
        projectTitle: project.title,
        hasImage: false,
        hasGif: false,
      });
      expect(mine[1].isReply).toBe(false);
      expect(mine[0].hiddenAt).toBeInstanceOf(Date);
      expect(total).toBeGreaterThanOrEqual(2);
    }));

  it("pages through every one exactly once", () =>
    withRollback(async (tx) => {
      const { first, reply } = await setup(tx);
      // The same hidden time: ties must neither repeat nor skip
      await tx
        .update(Comments)
        .set({ hiddenAt: new Date() })
        .where(inArray(Comments.id, [first.id, reply.id]));

      const seen: string[] = [];
      let cursor: string | undefined;
      let guard = 0;
      do {
        const page = await getHiddenComments({ cursor, limit: 1 });
        expect(page.items.length).toBeLessThanOrEqual(1);
        seen.push(...page.items.map((c) => c.id));
        cursor = page.nextCursor ?? undefined;
      } while (cursor && ++guard < 500);

      expect(new Set(seen).size).toBe(seen.length);
      expect(seen).toContain(first.id);
      expect(seen).toContain(reply.id);
    }));

  it("an unhidden comment leaves the list, the count and the badge", () =>
    withRollback(async (tx) => {
      allowBatch(tx);
      const { first } = await setup(tx);
      const before = await getHiddenCommentCount();
      const badgeBefore = (await getAdminBadges())["/admin/posts"];

      await updateCommentHidden({ commentId: first.id, hidden: true });
      expect(await getHiddenCommentCount()).toBe(before + 1);
      expect((await getAdminBadges())["/admin/posts"]).toBe(badgeBefore + 1);

      await updateCommentHidden({ commentId: first.id, hidden: false });
      expect(await getHiddenCommentCount()).toBe(before);
      expect((await getAdminBadges())["/admin/posts"]).toBe(badgeBefore);
      const { items } = await getHiddenComments({});
      expect(items.map((c) => c.id)).not.toContain(first.id);
    }));

  it("is flagged in the users comment list", () =>
    withRollback(async (tx) => {
      const { first, visible } = await setup(tx);
      await updateCommentHidden({ commentId: first.id, hidden: true });

      // The list searches comment text and author names
      const flag = async (q: string, id: string) =>
        (await getRecentComments({ q })).items.find((c) => c.id === id)?.hidden;
      expect(await flag("alice, hidden first", first.id)).toBe(true);
      expect(await flag("never hidden", visible.id)).toBe(false);
    }));
});
