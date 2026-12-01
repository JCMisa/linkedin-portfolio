import { describe, expect, it } from "vitest";
import { applyReaction, type ReactionSummary } from "./reactions";

const none: ReactionSummary = { myReaction: null, total: 0, top: [] };

describe("applyReaction (optimistic updates)", () => {
  it("adds a first reaction", () => {
    expect(applyReaction(none, "like")).toEqual({
      myReaction: "like",
      total: 1,
      top: [{ type: "like", count: 1 }],
    });
  });

  it("removes your reaction", () => {
    const liked = applyReaction(none, "like");
    expect(applyReaction(liked, null)).toEqual(none);
  });

  it("changing keeps the total and moves the count", () => {
    const current: ReactionSummary = {
      myReaction: "like",
      total: 3,
      top: [
        { type: "like", count: 2 },
        { type: "love", count: 1 },
      ],
    };
    expect(applyReaction(current, "love")).toEqual({
      myReaction: "love",
      total: 3,
      top: [
        { type: "love", count: 2 },
        { type: "like", count: 1 },
      ],
    });
  });

  it("keeps at most three types, most used first, ties by name", () => {
    const current: ReactionSummary = {
      myReaction: null,
      total: 3,
      top: [
        { type: "like", count: 1 },
        { type: "love", count: 1 },
        { type: "celebrate", count: 1 },
      ],
    };
    const next = applyReaction(current, "funny");
    expect(next.total).toBe(4);
    expect(next.top.map((r) => r.type)).toEqual(["celebrate", "funny", "like"]);
  });

  it("choosing the same reaction changes nothing", () => {
    const liked = applyReaction(none, "like");
    expect(applyReaction(liked, "like")).toBe(liked);
  });
});
