import Image from "next/image";
import { cn } from "@/lib/utils";
import { REACTION_ICONS, type ReactionType } from "../constants";

/** A reaction's emoji. Decorative: name the reaction next to it. */
export function ReactionIcon({
  type,
  className,
}: {
  type: ReactionType;
  className?: string;
}) {
  return (
    <Image
      src={REACTION_ICONS[type]}
      alt=""
      width={32}
      height={32}
      draggable={false}
      className={cn("size-5 shrink-0", className)}
    />
  );
}

/** The emoji in a small round chip, for stacked icons and avatar badges. */
export function ReactionChip({
  type,
  className,
}: {
  type: ReactionType;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-4.5 shrink-0 items-center justify-center rounded-full bg-secondary ring-2 ring-card",
        className,
      )}
    >
      <ReactionIcon type={type} className="size-3" />
    </span>
  );
}
