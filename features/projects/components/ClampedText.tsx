"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Text cut to three lines with an inline "…more" at the end of the last
 * line, like LinkedIn. The button only appears when the text is cut.
 */
export function ClampedText({
  children,
  className,
  as: Tag = "p",
  translate,
  lang,
}: {
  /** A function can render the collapsed text more compactly. */
  children: ReactNode | ((expanded: boolean) => ReactNode);
  className?: string;
  /** "div" when the children are blocks (a heading and a paragraph). */
  as?: "p" | "div";
  /** "no" keeps the text as written (the "…more" button still translates). */
  translate?: "no";
  /** Set when the text is in another language than the page. */
  lang?: string;
}) {
  const ref = useRef<HTMLParagraphElement & HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [cut, setCut] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || expanded) return;
    const measure = () => setCut(el.scrollHeight > el.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [expanded, children]);

  return (
    <div className="relative">
      <Tag
        ref={ref}
        translate={translate}
        lang={lang}
        className={cn(
          "text-sm break-words whitespace-pre-wrap",
          !expanded && "line-clamp-3",
          className,
        )}
      >
        {typeof children === "function" ? children(expanded) : children}
      </Tag>
      {cut && !expanded && (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="absolute right-0 bottom-0 cursor-pointer bg-card pl-1 text-sm text-muted-foreground before:absolute before:inset-y-0 before:right-full before:w-6 before:bg-linear-to-l before:from-card before:to-transparent hover:text-primary hover:underline"
        >
          …more
        </button>
      )}
      {cut && expanded && (
        <button
          type="button"
          onClick={() => setExpanded(false)}
          className="mt-1 cursor-pointer text-sm text-muted-foreground hover:text-primary hover:underline"
        >
          Show less
        </button>
      )}
    </div>
  );
}
