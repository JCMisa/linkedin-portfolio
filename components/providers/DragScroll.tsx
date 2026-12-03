"use client";

import { useEffect } from "react";

/** Elements that scroll sideways and can be dragged with a mouse. */
const SELECTOR = "[data-drag-scroll]";
/** Below this many pixels a press is still a click, not a drag. */
const DRAG_THRESHOLD = 5;

const stripOf = (target: EventTarget | null) =>
  target instanceof Element ? target.closest<HTMLElement>(SELECTOR) : null;

const overflows = (el: HTMLElement) => el.scrollWidth > el.clientWidth + 1;

/**
 * Lets a mouse drag any `data-drag-scroll` strip sideways, like a phone
 * swipe (touch already scrolls natively, so only mouse pointers are
 * handled). Mounted once in the root layout and delegated from `document`,
 * so server components only need the attribute. The strip gets
 * `data-overflowing` while it has more to show (the grab cursor in
 * globals.css) and `data-dragging` during a drag. A press that moved more
 * than a few pixels doesn't click the link or button under it.
 */
export function DragScroll() {
  useEffect(() => {
    let drag: {
      el: HTMLElement;
      startX: number;
      startLeft: number;
      moved: boolean;
    } | null = null;

    // Cursor hint: checked as the mouse enters, so it's always current
    const onPointerOver = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const el = stripOf(e.target);
      if (!el) return;
      el.toggleAttribute("data-overflowing", overflows(el));
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      const el = stripOf(e.target);
      if (!el || !overflows(el)) return;
      drag = { el, startX: e.clientX, startLeft: el.scrollLeft, moved: false };
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!drag) return;
      const dx = e.clientX - drag.startX;
      if (!drag.moved) {
        if (Math.abs(dx) < DRAG_THRESHOLD) return;
        drag.moved = true;
        drag.el.setAttribute("data-dragging", "");
        window.getSelection()?.removeAllRanges();
      }
      drag.el.scrollLeft = drag.startLeft - dx;
    };

    const onPointerUp = () => {
      if (!drag) return;
      const { el, moved } = drag;
      drag = null;
      el.removeAttribute("data-dragging");
      if (!moved) return;
      // The click that ends a drag must not open what's under the cursor
      const swallow = (e: MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
      };
      window.addEventListener("click", swallow, { capture: true, once: true });
      // No click comes when the mouse was released outside the strip
      window.setTimeout(
        () => window.removeEventListener("click", swallow, { capture: true }),
        0,
      );
    };

    // Links and images would otherwise start a native drag-and-drop
    const onDragStart = (e: DragEvent) => {
      if (stripOf(e.target)) e.preventDefault();
    };

    document.addEventListener("pointerover", onPointerOver);
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    document.addEventListener("dragstart", onDragStart);
    return () => {
      document.removeEventListener("pointerover", onPointerOver);
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      document.removeEventListener("dragstart", onDragStart);
    };
  }, []);

  return null;
}
