"use client";

import { ThumbsUpIcon } from "lucide-react";
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  REACTION_LABELS,
  REACTION_TYPES,
  type ReactionType,
} from "../constants";
import { ReactionIcon } from "./ReactionIcon";

const HOVER_OPEN_MS = 500;
const HOVER_CLOSE_MS = 300;
const LONG_PRESS_MS = 400;

const LABEL_COLORS: Record<ReactionType, string> = {
  like: "text-primary hover:text-primary",
  celebrate: "text-reaction-celebrate hover:text-reaction-celebrate",
  support: "text-reaction-support hover:text-reaction-support",
  love: "text-reaction-love hover:text-reaction-love",
  insightful: "text-reaction-insightful hover:text-reaction-insightful",
  funny: "text-reaction-funny hover:text-reaction-funny",
};

/**
 * LinkedIn's "Like" button. A click toggles Like (or removes your current
 * reaction); the bar with all six opens on mouse hover, on a long press, or
 * with the up arrow key.
 */
export function ReactionButton({
  reaction,
  onReact,
  className,
  iconClassName = "size-5",
  disabled,
}: {
  /** The viewer's current reaction. */
  reaction: ReactionType | null;
  onReact: (next: ReactionType | null) => void;
  className?: string;
  /** Size of the button's own icon ("size-4" in comments). */
  iconClassName?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  /** The one reaction in the bar that Tab focus belongs to. */
  const [activeIndex, setActiveIndex] = useState(0);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const openTimer = useRef<number>(undefined);
  const closeTimer = useRef<number>(undefined);
  const longPressed = useRef(false);
  const touching = useRef(false);
  const openedByKeyboard = useRef(false);
  const hintId = useId();

  const clearTimers = () => {
    window.clearTimeout(openTimer.current);
    window.clearTimeout(closeTimer.current);
  };

  // Pages are kept alive when you navigate away (Activity): close the bar
  useLayoutEffect(
    () => () => {
      window.clearTimeout(openTimer.current);
      window.clearTimeout(closeTimer.current);
      setOpen(false);
    },
    [],
  );

  const focusItem = (index: number) => {
    setActiveIndex(index);
    barRef.current?.querySelectorAll("button")[index]?.focus();
  };

  const openFromKeyboard = () => {
    clearTimers();
    openedByKeyboard.current = true;
    const index = reaction ? REACTION_TYPES.indexOf(reaction) : 0;
    setActiveIndex(index);
    if (open) focusItem(index);
    else setOpen(true);
  };

  const closeAndRefocus = () => {
    clearTimers();
    setOpen(false);
    if (barRef.current?.contains(document.activeElement)) {
      buttonRef.current?.focus();
    }
  };

  const onPointerEnter = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    window.clearTimeout(closeTimer.current);
    if (open) return;
    openTimer.current = window.setTimeout(() => {
      openedByKeyboard.current = false;
      setOpen(true);
    }, HOVER_OPEN_MS);
  };

  const onPointerLeave = (e: PointerEvent) => {
    window.clearTimeout(openTimer.current);
    if (e.pointerType !== "mouse") return;
    closeTimer.current = window.setTimeout(
      () => setOpen(false),
      HOVER_CLOSE_MS,
    );
  };

  const onPointerDown = (e: PointerEvent) => {
    longPressed.current = false;
    touching.current = e.pointerType !== "mouse";
    if (!touching.current) return;
    openTimer.current = window.setTimeout(() => {
      longPressed.current = true;
      openedByKeyboard.current = false;
      setOpen(true);
    }, LONG_PRESS_MS);
  };

  /** Lifting the finger, or the touch turning into a scroll. */
  const cancelPress = () => {
    if (touching.current) window.clearTimeout(openTimer.current);
  };

  const onClick = () => {
    // The click that ends a long press only leaves the bar open
    if (longPressed.current) {
      longPressed.current = false;
      return;
    }
    clearTimers();
    setOpen(false);
    onReact(reaction ? null : "like");
  };

  const choose = (type: ReactionType) => {
    closeAndRefocus();
    if (type !== reaction) onReact(type);
  };

  const onBarKeyDown = (e: KeyboardEvent) => {
    const last = REACTION_TYPES.length - 1;
    const moves: Record<string, number> = {
      ArrowRight: activeIndex === last ? 0 : activeIndex + 1,
      ArrowLeft: activeIndex === 0 ? last : activeIndex - 1,
      Home: 0,
      End: last,
    };
    if (e.key in moves) {
      e.preventDefault();
      focusItem(moves[e.key]);
    } else if (e.key === "Tab" || e.key === "ArrowDown") {
      e.preventDefault();
      closeAndRefocus();
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <button
          ref={buttonRef}
          type="button"
          disabled={disabled}
          aria-pressed={!!reaction}
          aria-describedby={hintId}
          aria-keyshortcuts="ArrowUp"
          onClick={onClick}
          onKeyDown={(e) => {
            longPressed.current = false;
            if (e.key !== "ArrowUp") return;
            e.preventDefault();
            openFromKeyboard();
          }}
          onPointerEnter={onPointerEnter}
          onPointerLeave={onPointerLeave}
          onPointerDown={onPointerDown}
          onPointerUp={cancelPress}
          onPointerCancel={cancelPress}
          // A long press must not open the browser's own menu
          onContextMenu={(e) => {
            if (touching.current) e.preventDefault();
          }}
          className={cn(
            "touch-manipulation select-none [-webkit-touch-callout:none]",
            className,
            reaction && LABEL_COLORS[reaction],
          )}
        >
          {reaction ? (
            <ReactionIcon type={reaction} className={iconClassName} />
          ) : (
            <ThumbsUpIcon className={iconClassName} />
          )}
          {reaction ? REACTION_LABELS[reaction] : "Like"}
        </button>
      </PopoverAnchor>
      <span id={hintId} className="sr-only">
        Press the up arrow key for more reactions.
      </span>

      <PopoverContent
        ref={barRef}
        side="top"
        align="start"
        sideOffset={6}
        collisionPadding={8}
        role="toolbar"
        aria-label="Reactions"
        className="flex w-auto gap-0.5 rounded-full p-1"
        onKeyDown={onBarKeyDown}
        onPointerEnter={() => window.clearTimeout(closeTimer.current)}
        onPointerLeave={onPointerLeave}
        // Hovering must not steal focus; the keyboard moves into the bar
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          if (openedByKeyboard.current) focusItem(activeIndex);
        }}
        onCloseAutoFocus={(e) => e.preventDefault()}
        onEscapeKeyDown={closeAndRefocus}
        // The button is part of this control, not "outside" the bar
        onInteractOutside={(e) => {
          if (buttonRef.current?.contains(e.target as Node)) e.preventDefault();
        }}
      >
        {REACTION_TYPES.map((type, i) => (
          <button
            key={type}
            type="button"
            tabIndex={i === activeIndex ? 0 : -1}
            aria-label={REACTION_LABELS[type]}
            aria-pressed={reaction === type}
            onClick={() => choose(type)}
            className="group relative flex size-10 cursor-pointer items-center justify-center rounded-full aria-pressed:bg-accent"
          >
            <ReactionIcon
              type={type}
              className="size-8 transition-transform duration-150 group-hover:-translate-y-1 group-hover:scale-125 group-focus-visible:-translate-y-1 group-focus-visible:scale-125 motion-reduce:transition-none"
            />
            <span
              aria-hidden
              className="pointer-events-none absolute bottom-full mb-2 rounded-full bg-foreground px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-background opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
            >
              {REACTION_LABELS[type]}
            </span>
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
}
