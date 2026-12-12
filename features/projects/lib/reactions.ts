/**
 * Reaction summaries, shared by the server reads/actions and the optimistic
 * updates in the browser (zod-free, no server imports).
 */
import type { ReactionType } from "../constants";

export type ReactionCount = { type: ReactionType; count: number };

/** What a post shows about its reactions. */
export type ReactionSummary = {
  /** The viewer's own reaction (always null when signed out). */
  myReaction: ReactionType | null;
  total: number;
  /** The most used types, most used first (at most TOP_REACTIONS). */
  top: ReactionCount[];
};

export const TOP_REACTIONS = 3;

/** Same order as the SQL: most used first, ties by type name. */
export function byMostUsed(a: ReactionCount, b: ReactionCount) {
  return b.count - a.count || a.type.localeCompare(b.type);
}

/**
 * The summary as it will look once the viewer's reaction becomes `next`
 * (null removes it). Only the top types are known here, so the result is a
 * close estimate until the server's answer replaces it.
 */
export function applyReaction(
  current: ReactionSummary,
  next: ReactionType | null,
): ReactionSummary {
  const previous = current.myReaction;
  if (previous === next) return current;

  const counts = new Map(current.top.map((r) => [r.type, r.count]));
  if (previous) counts.set(previous, (counts.get(previous) ?? 1) - 1);
  if (next) counts.set(next, (counts.get(next) ?? 0) + 1);

  return {
    myReaction: next,
    total: current.total + (next ? 1 : 0) - (previous ? 1 : 0),
    top: [...counts]
      .map(([type, count]) => ({ type, count }))
      .filter((r) => r.count > 0)
      .sort(byMostUsed)
      .slice(0, TOP_REACTIONS),
  };
}
