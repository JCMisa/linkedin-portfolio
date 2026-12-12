export type EdgeFadeDirection = "none" | "left" | "right" | "both";

/** Maps scrollability flags (`canScrollPrev`, `canScrollNext`) to active edge fades. */
export function getEdgeFadeDirection(
  canScrollPrev: boolean,
  canScrollNext: boolean,
): EdgeFadeDirection {
  if (canScrollPrev && canScrollNext) return "both";
  if (canScrollPrev) return "left";
  if (canScrollNext) return "right";
  return "none";
}

/** Static Tailwind CSS mask utilities for each edge-fade state. */
export const EDGE_FADE_CLASS: Record<EdgeFadeDirection, string> = {
  none: "",
  right: "mask-[linear-gradient(to_right,black_88%,transparent)]",
  left: "mask-[linear-gradient(to_right,transparent,black_12%)]",
  both: "mask-[linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]",
};
