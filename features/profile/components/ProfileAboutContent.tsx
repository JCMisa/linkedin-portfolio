"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { RichTextContent } from "@/components/shared/RichTextContent";
import type { RichTextNode } from "@/lib/rich-text";
import { cn } from "@/lib/utils";

interface ProfileAboutContentProps {
  nodes: RichTextNode[];
}

/**
 * Renders pre-sanitized About rich-text AST nodes via `RichTextContent` with a
 * LinkedIn-style "…see more" / "Show less" toggle.
 */
export function ProfileAboutContent({ nodes }: ProfileAboutContentProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useLayoutEffect(() => {
    const el = contentRef.current;
    if (!el || expanded) return;

    const measure = () => setOverflows(el.scrollHeight > el.clientHeight + 2);
    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [expanded, nodes]);

  return (
    <div className="mt-4">
      <div className="relative">
        <div
          ref={contentRef}
          className={cn(!expanded && "max-h-24 overflow-hidden")}
        >
          <RichTextContent nodes={nodes} />
        </div>

        {overflows && !expanded && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-linear-to-t from-card to-transparent"
          />
        )}
      </div>

      {overflows && (
        <div className="mt-2 flex justify-end">
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((prev) => !prev)}
            className="cursor-pointer text-sm font-medium text-muted-foreground transition-colors hover:text-primary hover:underline"
          >
            {expanded ? "Show less" : "…see more"}
          </button>
        </div>
      )}
    </div>
  );
}
