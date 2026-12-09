"use client";

import {
  Fragment,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { AboutNode } from "@/features/profile/lib/sanitize-about";
import { cn } from "@/lib/utils";

interface ProfileAboutContentProps {
  nodes: AboutNode[];
}

function renderAboutNode(node: AboutNode, key: string): ReactNode {
  if (node.type === "text") {
    return node.text;
  }
  if (node.type === "br") {
    return <br key={key} />;
  }

  const children = node.children.map((child, idx) =>
    renderAboutNode(child, `${key}-${idx}`),
  );

  switch (node.tag) {
    case "p":
      return (
        <p key={key} className="mb-3 last:mb-0">
          {children}
        </p>
      );
    case "strong":
      return (
        <strong key={key} className="font-semibold text-foreground">
          {children}
        </strong>
      );
    case "em":
      return <em key={key}>{children}</em>;
    case "u":
      return <u key={key}>{children}</u>;
    case "ul":
      return (
        <ul key={key} className="mb-3 list-disc space-y-1 pl-5 last:mb-0">
          {children}
        </ul>
      );
    case "ol":
      return (
        <ol key={key} className="mb-3 list-decimal space-y-1 pl-5 last:mb-0">
          {children}
        </ol>
      );
    case "li":
      return (
        <li key={key} className="[&>p]:mb-0">
          {children}
        </li>
      );
    case "a":
      return (
        <a
          key={key}
          href={node.href}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-primary underline underline-offset-2 hover:text-primary-hover"
        >
          {children}
        </a>
      );
  }
}

/**
 * Renders pre-sanitized About rich-text AST nodes as native React elements (zero
 * raw HTML injection) with a LinkedIn-style "…see more" / "Show less" toggle.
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
          className={cn(
            "text-sm leading-relaxed text-muted-foreground",
            !expanded && "max-h-24 overflow-hidden",
          )}
        >
          {nodes.map((node, idx) => (
            <Fragment key={idx}>{renderAboutNode(node, String(idx))}</Fragment>
          ))}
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
