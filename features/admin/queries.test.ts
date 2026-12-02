import { afterAll, describe, expect, it, vi } from "vitest";
import { Comments, Likes, ProjectShares } from "@/db/schema";
import { closePool, withRollback } from "@/test/db";
import { seed } from "@/test/fixtures";
import { getAdminOverview } from "./queries";

/*
 * The overview's numbers against the real database, inside a rolled-back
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

describe("admin overview", () => {
  it("counts reactions, comments (with replies) and shares", () =>
    withRollback(async (tx) => {
      allowBatch(tx);
      const before = await getAdminOverview(7);

      const { project, users } = await seed(tx);
      const projectId = project.id;
      const { alice, bob } = users;
      await tx.insert(Likes).values([
        { projectId, userId: alice.id, type: "love" },
        { projectId, userId: bob.id, type: "like" },
      ]);
      const [comment] = await tx
        .insert(Comments)
        .values({ projectId, userId: alice.id, content: "hi" })
        .returning({ id: Comments.id });
      await tx.insert(Comments).values({
        projectId,
        userId: bob.id,
        parentId: comment.id,
        content: "reply",
      });
      await tx.insert(ProjectShares).values([
        { projectId, userId: bob.id, channel: "copy" },
        { projectId, channel: "x" }, // anonymous
      ]);

      const after = await getAdminOverview(7);
      for (const key of ["reactions", "comments", "shares"] as const) {
        expect(
          after.totals[key].current - before.totals[key].current,
          key,
        ).toBe(2);
        expect(after.totals[key].total - before.totals[key].total, key).toBe(2);
        expect(after.daily[key].at(-1)! - before.daily[key].at(-1)!, key).toBe(
          2,
        );
      }

      // Ranked only when it makes the top five; then the parts are right
      const top = after.topProjects.find((p) => p.id === projectId);
      if (top) {
        expect(top).toMatchObject({ reactions: 2, comments: 2, shares: 2 });
      }

      const texts = after.activity.map((a) => `${a.who} ${a.text}`);
      expect(texts).toContain(
        `Test bob replied to a comment on ${project.title}`,
      );
      expect(texts).toContain(`Test bob shared ${project.title}`);
      expect(texts).toContain(`Test alice loves ${project.title}`);
      // The anonymous share has nobody to name
      expect(
        after.activity.filter(
          (a) => a.kind === "share" && a.text.includes(project.title),
        ),
      ).toHaveLength(1);
      expect(
        after.activity.filter((a) => a.kind === "reaction").length,
      ).toBeLessThanOrEqual(3);
    }));
});
