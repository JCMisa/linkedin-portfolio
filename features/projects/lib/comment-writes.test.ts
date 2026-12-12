import { count, eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import {
  CommentMentions,
  CommentReactions,
  Comments,
  Users,
} from "@/db/schema";
import { closePool, committed, withRollback } from "@/test/db";
import { seed } from "@/test/fixtures";
import {
  commentImagesOfProject,
  commentImagesOfUser,
  extractMentionIds,
  insertComment,
  removeComment,
  updateCommentHidden,
  updateCommentText,
  upsertCommentReaction,
} from "./comment-writes";

/*
 * The comment rules, against the real database. Each test seeds its own
 * rows inside a transaction that is rolled back afterwards.
 */

const NOT_FOUND = "That comment no longer exists.";

afterAll(() => closePool());

describe("images lost to a cascade", () => {
  it("are found for a project and for an account", () =>
    withRollback(async (tx) => {
      const { run, project, other, users } = await seed(tx);
      const url = (name: string) => `https://example.invalid/${name}`;
      const add = async (
        userId: number,
        name: string,
        { parentId, projectId = project.id }: Record<string, string> = {},
      ) => {
        const [row] = await tx
          .insert(Comments)
          .values({
            projectId,
            userId,
            parentId,
            content: "",
            imageUrl: url(name),
            imagePublicId: name,
          })
          .returning({ id: Comments.id });
        return row.id;
      };
      const alices = await add(users.alice.id, "alice");
      await add(users.bob.id, "bob-replies-alice", { parentId: alices });
      await add(users.bob.id, "bob");
      await add(users.alice.id, "alice-elsewhere", { projectId: other.id });

      expect((await commentImagesOfProject(project.id)).sort()).toEqual(
        ["alice", "bob", "bob-replies-alice"].map(url),
      );
      expect((await commentImagesOfUser(`${run}_alice`)).sort()).toEqual(
        ["alice", "alice-elsewhere", "bob-replies-alice"].map(url),
      );
    }));
});

describe("creating comments and replies", () => {
  it("replies stay one level deep", () =>
    withRollback(async (tx) => {
      const { project, A, B } = await seed(tx);
      const c1 = await insertComment(A, {
        projectId: project.id,
        content: "hi",
      });
      expect(c1.parentId).toBeNull();

      const r1 = await insertComment(B, {
        projectId: project.id,
        parentId: c1.id,
        content: "reply",
      });
      expect(r1.parentId).toBe(c1.id);

      const r2 = await insertComment(A, {
        projectId: project.id,
        parentId: r1.id,
        content: "reply to a reply",
      });
      expect(r2.parentId).toBe(c1.id);
    }));

  it("remember which comment a reply answers", () =>
    withRollback(async (tx) => {
      const { project, A, B } = await seed(tx);
      const projectId = project.id;
      const answered = async (id: string) => {
        const [row] = await tx
          .select({
            parentId: Comments.parentId,
            replyToId: Comments.replyToId,
          })
          .from(Comments)
          .where(eq(Comments.id, id));
        return row;
      };
      const c1 = await insertComment(A, { projectId, content: "hi" });
      const r1 = await insertComment(B, {
        projectId,
        parentId: c1.id,
        content: "reply",
      });
      const r2 = await insertComment(A, {
        projectId,
        parentId: r1.id,
        content: "reply to a reply",
      });

      expect(await answered(c1.id)).toEqual({
        parentId: null,
        replyToId: null,
      });
      expect(await answered(r1.id)).toEqual({
        parentId: c1.id,
        replyToId: c1.id,
      });
      expect(await answered(r2.id)).toEqual({
        parentId: c1.id,
        replyToId: r1.id,
      });

      // Deleting the answered reply keeps the newer one, no longer pointing
      await removeComment(B, r1.id);
      expect(await answered(r2.id)).toEqual({
        parentId: c1.id,
        replyToId: null,
      });
    }));

  it("refuses replies across projects, to missing comments or projects", () =>
    withRollback(async (tx) => {
      const { project, other, A, B } = await seed(tx);
      const c1 = await insertComment(A, {
        projectId: project.id,
        content: "hi",
      });

      await expect(
        insertComment(B, {
          projectId: other.id,
          parentId: c1.id,
          content: "x",
        }),
      ).rejects.toThrow(NOT_FOUND);
      await expect(
        insertComment(B, {
          projectId: project.id,
          parentId: crypto.randomUUID(),
          content: "x",
        }),
      ).rejects.toThrow(NOT_FOUND);
      await expect(
        insertComment(B, { projectId: crypto.randomUUID(), content: "x" }),
      ).rejects.toThrow("Project not found.");
    }));
});

describe("editing", () => {
  it("only the author may edit, not a stranger or the owner", () =>
    withRollback(async (tx) => {
      const { project, A, B, O } = await seed(tx);
      const c1 = await insertComment(A, {
        projectId: project.id,
        content: "hi",
      });
      const own = "You can only edit your own comments.";

      await expect(
        updateCommentText(B, { commentId: c1.id, content: "hacked" }),
      ).rejects.toThrow(own);
      await expect(
        updateCommentText(O, { commentId: c1.id, content: "hacked" }),
      ).rejects.toThrow(own);

      await updateCommentText(A, { commentId: c1.id, content: "hello" });
      const [row] = await tx
        .select()
        .from(Comments)
        .where(eq(Comments.id, c1.id));
      expect(row.content).toBe("hello");
      expect(row.editedAt).not.toBeNull();
    }));

  it("an unchanged edit isn't marked edited; empty text is refused", () =>
    withRollback(async (tx) => {
      const { project, A } = await seed(tx);
      const c1 = await insertComment(A, {
        projectId: project.id,
        content: "hi",
      });

      await updateCommentText(A, { commentId: c1.id, content: "hi" });
      const [row] = await tx
        .select()
        .from(Comments)
        .where(eq(Comments.id, c1.id));
      expect(row.editedAt).toBeNull();

      await expect(
        updateCommentText(A, { commentId: c1.id, content: "" }),
      ).rejects.toThrow("Comment can't be empty");
    }));
});

describe("hiding", () => {
  it("hiding twice keeps the first time; unhiding clears it", () =>
    withRollback(async (tx) => {
      const { project, A } = await seed(tx);
      const c1 = await insertComment(A, {
        projectId: project.id,
        content: "hi",
      });
      const hiddenAt = async () =>
        (await tx.select().from(Comments).where(eq(Comments.id, c1.id)))[0]
          .hiddenAt;

      await updateCommentHidden({ commentId: c1.id, hidden: true });
      const first = await hiddenAt();
      expect(first).not.toBeNull();
      await updateCommentHidden({ commentId: c1.id, hidden: true });
      expect((await hiddenAt())?.getTime()).toBe(first?.getTime());

      await updateCommentHidden({ commentId: c1.id, hidden: false });
      expect(await hiddenAt()).toBeNull();
    }));

  it("refuses a missing comment", () =>
    withRollback(async () => {
      await expect(
        updateCommentHidden({ commentId: crypto.randomUUID(), hidden: true }),
      ).rejects.toThrow(NOT_FOUND);
    }));
});

describe("deleting", () => {
  it("the author or the owner may delete; a stranger may not", () =>
    withRollback(async (tx) => {
      const { project, A, B, O } = await seed(tx);
      const c1 = await insertComment(A, {
        projectId: project.id,
        content: "hi",
      });
      const r1 = await insertComment(B, {
        projectId: project.id,
        parentId: c1.id,
        content: "reply",
      });

      await expect(removeComment(B, c1.id)).rejects.toThrow(
        "You can only delete your own comments.",
      );
      expect((await removeComment(O, r1.id)).id).toBe(r1.id);
      expect((await removeComment(A, c1.id)).id).toBe(c1.id);
      await expect(removeComment(A, c1.id)).rejects.toThrow(NOT_FOUND);
    }));

  it("cascades to replies and reactions, and returns their images", () =>
    withRollback(async (tx) => {
      const { project, A, B } = await seed(tx);
      const c1 = await insertComment(A, {
        projectId: project.id,
        content: "hi",
      });
      const r1 = await insertComment(B, {
        projectId: project.id,
        parentId: c1.id,
        content: "reply",
      });
      const url = "https://res.cloudinary.com/x/image/upload/v1/comments/a.png";
      await tx
        .update(Comments)
        .set({ imageUrl: url, imagePublicId: "comments/a" })
        .where(eq(Comments.id, r1.id));
      await upsertCommentReaction(B, { commentId: c1.id, type: "like" });
      await upsertCommentReaction(A, { commentId: r1.id, type: "love" });

      const result = await removeComment(A, c1.id);
      expect(result.imageUrls).toEqual([url]);

      const [replies] = await tx
        .select({ n: count() })
        .from(Comments)
        .where(eq(Comments.parentId, c1.id));
      const reactionsOn = async (commentId: string) =>
        (
          await tx
            .select({ n: count() })
            .from(CommentReactions)
            .where(eq(CommentReactions.commentId, commentId))
        )[0].n;
      expect(replies.n).toBe(0);
      expect(await reactionsOn(c1.id)).toBe(0);
      expect(await reactionsOn(r1.id)).toBe(0);
    }));
});

describe("reactions on comments", () => {
  it("set, change and remove keep the totals right", () =>
    withRollback(async (tx) => {
      const { project, A, B, O } = await seed(tx);
      const c1 = await insertComment(A, {
        projectId: project.id,
        content: "hi",
      });
      const react = (who: typeof A, type: "like" | "love" | null) =>
        upsertCommentReaction(who, { commentId: c1.id, type });

      await react(B, "love");
      await react(A, "like");
      let summary = await react(O, "like");
      expect(summary.total).toBe(3);
      expect(summary.top).toEqual([
        { type: "like", count: 2 },
        { type: "love", count: 1 },
      ]);

      summary = await react(B, "like");
      expect(summary.total).toBe(3);
      expect(summary.top).toEqual([{ type: "like", count: 3 }]);

      summary = await react(B, null);
      expect(summary).toMatchObject({ total: 2, myReaction: null });
    }));

  it("refuses a missing comment", () =>
    withRollback(async (tx) => {
      const { B } = await seed(tx);
      await expect(
        upsertCommentReaction(B, {
          commentId: crypto.randomUUID(),
          type: "like",
        }),
      ).rejects.toThrow(NOT_FOUND);
    }));
});

describe("test isolation", () => {
  it("rolls back everything a test wrote", async () => {
    let email = "";
    await withRollback(async (tx) => {
      email = (await seed(tx)).users.alice.email;
    });
    const rows = await committed
      .select({ id: Users.id })
      .from(Users)
      .where(eq(Users.email, email));
    expect(rows).toHaveLength(0);
  });
});

describe("attachments", () => {
  const gif = {
    gifUrl: "https://media.giphy.com/media/abc123/200.gif",
    gifId: "abc123",
  };
  const image = {
    imageUrl: "https://res.cloudinary.com/x/image/upload/v1/comments/p.png",
    imagePublicId: "comments/p",
  };

  it("a comment may be only a GIF or only an image; never empty", () =>
    withRollback(async (tx) => {
      const { project, A } = await seed(tx);
      const withGif = await insertComment(A, {
        projectId: project.id,
        content: "",
        attachment: gif,
      });
      const [row] = await tx
        .select()
        .from(Comments)
        .where(eq(Comments.id, withGif.id));
      expect(row).toMatchObject({ content: "", ...gif, imageUrl: null });

      await insertComment(A, {
        projectId: project.id,
        content: "",
        attachment: image,
      });
      await expect(
        insertComment(A, { projectId: project.id, content: "" }),
      ).rejects.toThrow("Comment can't be empty");
    }));

  it("edit can remove the attachment, and returns the image to delete", () =>
    withRollback(async (tx) => {
      const { project, A } = await seed(tx);
      const c = await insertComment(A, {
        projectId: project.id,
        content: "look",
        attachment: image,
      });

      // Keeping the image, the text may go
      expect(
        (await updateCommentText(A, { commentId: c.id, content: "" }))
          .removedImageUrl,
      ).toBeNull();
      // Removing it too would leave nothing
      await expect(
        updateCommentText(A, {
          commentId: c.id,
          content: "",
          removeAttachment: true,
        }),
      ).rejects.toThrow("Comment can't be empty");

      const result = await updateCommentText(A, {
        commentId: c.id,
        content: "just text now",
        removeAttachment: true,
      });
      expect(result.removedImageUrl).toBe(image.imageUrl);
      const [row] = await tx
        .select()
        .from(Comments)
        .where(eq(Comments.id, c.id));
      expect(row).toMatchObject({
        content: "just text now",
        imageUrl: null,
        imagePublicId: null,
      });
      expect(row.editedAt).not.toBeNull();
    }));

  it("the database refuses an image and a GIF together", () =>
    withRollback(async (tx) => {
      const { project, A } = await seed(tx);
      await expect(
        tx.insert(Comments).values({
          projectId: project.id,
          userId: A.id,
          content: "both",
          ...image,
          ...gif,
        }),
      ).rejects.toThrow();
    }));
});

describe("mentions", () => {
  it("extractMentionIds resolves verified participants, prefers candidates, and ignores emails/non-matches", () => {
    const participants = [
      { id: 1, name: "Alice" },
      { id: 2, name: "Alice Smith" },
      { id: 3, name: "Alex" },
      { id: 4, name: "Alex" },
      { id: 5, name: "Bob" },
    ];

    expect(
      extractMentionIds(
        "Hey @alice smith, @alex! Ignore mail@Alice and @BobDylan",
        participants,
        [4, 999],
        5,
      ),
    ).toEqual([2, 4]);
  });

  it("persists verified participant mentions on insert and syncs edits", () =>
    withRollback(async (tx) => {
      const { project, other, A, B, O, users } = await seed(tx);
      const mentionedOf = async (commentId: string) =>
        (
          await tx
            .select({ id: CommentMentions.mentionedUserId })
            .from(CommentMentions)
            .where(eq(CommentMentions.commentId, commentId))
        ).map((r) => r.id);

      // Alice comments on `project`; Owner comments only on `other` so Owner is
      // not a participant on `project` (fixture owner is not OWNER_CLERK_USER_ID).
      await insertComment(A, { projectId: project.id, content: "hi" });
      await insertComment(O, { projectId: other.id, content: "elsewhere" });

      const reply = await insertComment(B, {
        projectId: project.id,
        content: "Thanks @Test alice, @Test owner, and @Test bob!",
        mentionUserIds: [users.alice.id, users.owner.id, users.bob.id],
      });
      // Only Alice is a non-self participant of `project`
      expect(await mentionedOf(reply.id)).toEqual([users.alice.id]);

      // Now Owner comments on `project` and Bob edits to mention Owner instead of Alice
      await insertComment(O, { projectId: project.id, content: "joining" });
      await updateCommentText(B, {
        commentId: reply.id,
        content: "Actually @Test owner, look at this",
        mentionUserIds: [users.owner.id],
      });
      expect(await mentionedOf(reply.id)).toEqual([users.owner.id]);

      // Removing all @mentions clears comment_mentions
      await updateCommentText(B, {
        commentId: reply.id,
        content: "No mentions anymore",
      });
      expect(await mentionedOf(reply.id)).toEqual([]);
    }));
});
