import { afterAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import {
  Comments,
  Concerns,
  ContactInquiries,
  Feedback,
  Likes,
  ProjectShares,
  Users,
} from "@/db/schema";
import { closePool, withRollback } from "@/test/db";
import { seed } from "@/test/fixtures";
import { activityKinds, ACTIVITY_FILTERS } from "./constants";
import { readActivityPage, type ActivityEvent } from "./activity-queries";

/*
 * The activity feed against the real database, inside a rolled-back
 * transaction. Test rows are dated in 2099 so they come before any real
 * row, newest first. The owner check only makes sense in a Next request.
 */
vi.mock("./guard", () => ({ assertOwner: async () => ({}) }));
vi.mock("next/server", () => ({ connection: async () => {} }));

afterAll(() => closePool());

type Tx = Parameters<Parameters<typeof withRollback>[0]>[0];

const at = (second: number) =>
  new Date(`2099-01-01T00:00:${String(second).padStart(2, "0")}.000Z`);

/** One of each event, plus the owner's own (left out of the feed). */
async function seedEvents(tx: Tx) {
  const fixture = await seed(tx);
  const { project, users } = fixture;
  const { alice, bob, owner } = users;
  const projectId = project.id;

  await tx
    .update(Users)
    .set({ createdAt: at(7) })
    .where(eq(Users.id, bob.id));
  await tx
    .update(Users)
    .set({ createdAt: at(9) })
    .where(eq(Users.id, owner.id));

  const [reaction] = await tx
    .insert(Likes)
    .values({ projectId, userId: alice.id, type: "love", createdAt: at(6) })
    .returning();
  await tx
    .insert(Likes)
    .values({ projectId, userId: owner.id, type: "like", createdAt: at(8) });
  const [comment] = await tx
    .insert(Comments)
    .values({
      projectId,
      userId: alice.id,
      content: "Nice work",
      createdAt: at(5),
    })
    .returning();
  const [reply] = await tx
    .insert(Comments)
    .values({
      projectId,
      userId: bob.id,
      parentId: comment.id,
      content: "Agreed",
      hiddenAt: at(5),
      createdAt: at(4),
    })
    .returning();
  await tx.insert(Comments).values({
    projectId,
    userId: owner.id,
    parentId: comment.id,
    content: "Thanks!",
    createdAt: at(8),
  });
  // An anonymous share and a message at the same moment: ties break by kind
  const [share] = await tx
    .insert(ProjectShares)
    .values({ projectId, channel: "x", createdAt: at(3) })
    .returning();
  await tx
    .insert(ProjectShares)
    .values({ projectId, userId: owner.id, channel: "copy", createdAt: at(8) });
  const [message] = await tx
    .insert(Concerns)
    .values({
      userId: alice.id,
      name: "Alice A.",
      email: "alice@example.invalid",
      topic: "job",
      subject: "A role for you",
      message: "We would like to talk.",
      createdAt: at(3),
    })
    .returning();
  const [call] = await tx
    .insert(ContactInquiries)
    .values({
      userId: bob.id,
      visitorName: " ",
      purpose: "Project",
      rawTranscript: [],
      createdAt: at(2),
    })
    .returning();
  const [feedback] = await tx
    .insert(Feedback)
    .values({
      userId: bob.id,
      rating: 4,
      message: "Great portfolio",
      updatedAt: at(1),
    })
    .returning();

  /** Newest first, as the feed should list them. */
  const expected: Pick<ActivityEvent, "kind" | "id">[] = [
    { kind: "member", id: String(bob.id) },
    { kind: "reaction", id: reaction.id },
    { kind: "comment", id: comment.id },
    { kind: "reply", id: reply.id },
    { kind: "share", id: share.id },
    { kind: "message", id: message.id },
    { kind: "voice", id: call.id },
    { kind: "feedback", id: feedback.id },
  ];
  return { ...fixture, ownerClerkId: owner.userId, expected };
}

const ref = ({ kind, id }: Pick<ActivityEvent, "kind" | "id">) =>
  `${kind}:${id}`;

describe("activity feed", () => {
  it("merges every source newest first and leaves the owner out", () =>
    withRollback(async (tx) => {
      const { ownerClerkId, expected, project, users } = await seedEvents(tx);
      const { items } = await readActivityPage({
        ownerClerkId,
        limit: expected.length,
      });

      expect(items.map(ref)).toEqual(expected.map(ref));
      expect(items[0].at).toEqual(at(7));

      const byKind = Object.fromEntries(items.map((e) => [e.kind, e]));
      expect(byKind.member).toMatchObject({
        who: users.bob.name,
        userId: users.bob.id,
      });
      expect(byKind.reaction).toMatchObject({
        who: users.alice.name,
        userId: users.alice.id,
        projectId: project.id,
        project: project.title,
        detail: "love",
        hidden: false,
      });
      expect(byKind.comment).toMatchObject({
        userId: users.alice.id,
        detail: "Nice work",
      });
      expect(byKind.reply).toMatchObject({
        userId: users.bob.id,
        detail: "Agreed",
        hidden: true,
      });
      expect(byKind.share).toMatchObject({
        userId: null,
        who: null,
        image: null,
      });
      expect(byKind.message).toMatchObject({
        userId: users.alice.id,
        who: "Alice A.",
        detail: "A role for you",
      });
      // A blank name on a call reads as a guest
      expect(byKind.voice).toMatchObject({
        userId: users.bob.id,
        who: "Guest",
        detail: "Project",
      });
      expect(byKind.feedback).toMatchObject({
        userId: users.bob.id,
        detail: "4",
      });

      // A legacy voice call without an account keeps userId: null
      const [legacyCall] = await tx
        .insert(ContactInquiries)
        .values({
          visitorName: "Legacy visitor",
          purpose: "General",
          rawTranscript: [],
          createdAt: at(10),
        })
        .returning();
      const { items: withLegacy } = await readActivityPage({
        ownerClerkId,
        kinds: ["voice"],
        limit: 2,
      });
      expect(withLegacy.find((e) => e.id === legacyCall.id)?.userId).toBeNull();
    }));

  it("pages without gaps or repeats, ties included", () =>
    withRollback(async (tx) => {
      const { ownerClerkId, expected } = await seedEvents(tx);

      for (const limit of [1, 3, 5]) {
        const seen: string[] = [];
        let cursor: string | undefined;
        while (seen.length < expected.length) {
          const page = await readActivityPage({ ownerClerkId, limit, cursor });
          seen.push(...page.items.map(ref));
          expect(page.nextCursor, `limit ${limit}`).not.toBeNull();
          cursor = page.nextCursor!;
        }
        expect(seen.slice(0, expected.length), `limit ${limit}`).toEqual(
          expected.map(ref),
        );
      }
    }));

  it("shows only the kinds of each filter", () =>
    withRollback(async (tx) => {
      const { ownerClerkId, expected } = await seedEvents(tx);

      for (const { value } of ACTIVITY_FILTERS) {
        const kinds = activityKinds(value);
        const ours = expected.filter((e) => kinds.includes(e.kind));
        const { items } = await readActivityPage({
          ownerClerkId,
          kinds,
          limit: ours.length,
        });
        expect(items.map(ref), value).toEqual(ours.map(ref));
      }

      // One half of the comments source on its own
      const { items: replies } = await readActivityPage({
        ownerClerkId,
        kinds: ["reply"],
        limit: 1,
      });
      expect(replies.map(ref)).toEqual(
        expected.filter((e) => e.kind === "reply").map(ref),
      );
    }));

  it("returns nothing for no kinds", async () => {
    const page = await readActivityPage({ ownerClerkId: "x", kinds: [] });
    expect(page).toEqual({ items: [], nextCursor: null });
  });
});
