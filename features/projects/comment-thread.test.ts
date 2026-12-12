import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { Comments } from "@/db/schema";
import { closePool, withRollback } from "@/test/db";
import { seed } from "@/test/fixtures";
import { getCommentRepliesPage, getCommentThread } from "./queries";

/* The reads behind "?comment=<id>" links, in a rolled-back transaction. */

afterAll(() => closePool());

type Tx = Parameters<Parameters<typeof withRollback>[0]>[0];

const at = (second: number) =>
  new Date(`2099-01-01T00:00:${String(second).padStart(2, "0")}.000Z`);

/** A comment by Alice with 15 replies by Bob; the fourth is hidden. */
async function seedLongThread(tx: Tx) {
  const fixture = await seed(tx);
  const { project, users } = fixture;
  const [top] = await tx
    .insert(Comments)
    .values({
      projectId: project.id,
      userId: users.alice.id,
      content: "top",
      createdAt: at(0),
    })
    .returning();
  const replies = await tx
    .insert(Comments)
    .values(
      Array.from({ length: 15 }, (_, i) => ({
        projectId: project.id,
        userId: users.bob.id,
        parentId: top.id,
        content: `reply ${i + 1}`,
        createdAt: at(i + 1),
        hiddenAt: i === 3 ? at(30) : null,
      })),
    )
    .returning();
  replies.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  return { ...fixture, top, replies };
}

describe("a linked comment", () => {
  it("brings its thread, from the top comment or any reply", () =>
    withRollback(async (tx) => {
      const { project, top, replies } = await seedLongThread(tx);
      for (const id of [top.id, replies[11].id]) {
        const linked = await getCommentThread(id, null);
        expect(linked?.projectId).toBe(project.id);
        expect(linked?.thread).toMatchObject({
          id: top.id,
          content: "top",
          replyCount: 15,
          lastReply: { id: replies[14].id },
        });
      }
    }));

  it("is null once deleted", () =>
    withRollback(async (tx) => {
      const { replies } = await seedLongThread(tx);
      await tx.delete(Comments).where(eq(Comments.id, replies[0].id));
      expect(await getCommentThread(replies[0].id, null)).toBeNull();
    }));

  it("keeps hidden text from other visitors", () =>
    withRollback(async (tx) => {
      const { top, replies, viewers } = await seedLongThread(tx);
      const hidden = replies[3];
      const read = async (viewer: (typeof viewers)[keyof typeof viewers]) => {
        const page = await getCommentRepliesPage(
          top.id,
          undefined,
          viewer,
          undefined,
          hidden.id,
        );
        return page.items.find((r) => r.id === hidden.id);
      };
      expect(await read(viewers.public)).toMatchObject({
        hidden: true,
        content: null,
      });
      expect((await read(viewers.bob))?.content).toBe("reply 4");
    }));
});

describe("replies through a linked one", () => {
  it("reach it and one batch beyond, then page on without repeats", () =>
    withRollback(async (tx) => {
      const { top, replies } = await seedLongThread(tx);
      const read = (cursor?: string, through?: string) =>
        getCommentRepliesPage(top.id, cursor, null, 3, through);
      const ids = (rows: { id: string }[]) => rows.map((r) => r.id);

      const first = await read(undefined, replies[8].id);
      expect(ids(first.items)).toEqual(ids(replies.slice(0, 12)));
      const next = await read(first.nextCursor!, replies[8].id);
      expect(ids(next.items)).toEqual(ids(replies.slice(12)));
      expect(next.nextCursor).toBeNull();

      // A reply that is gone: just the usual first batch
      const missing = await read(undefined, crypto.randomUUID());
      expect(ids(missing.items)).toEqual(ids(replies.slice(0, 3)));
    }));
});
