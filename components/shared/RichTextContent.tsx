import { Fragment, type ReactNode } from "react";
import type { RichTextNode } from "@/lib/rich-text";
import { cn } from "@/lib/utils";

export interface RichTextContentProps {
  nodes: RichTextNode[];
  className?: string;
}

function renderRichTextNode(node: RichTextNode, key: string): ReactNode {
  if (node.type === "text") {
    return node.text;
  }
  if (node.type === "br") {
    return <br key={key} />;
  }

  const children = node.children.map((child, idx) =>
    renderRichTextNode(child, `${key}-${idx}`),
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
 * Renders pre-sanitized rich-text AST nodes as native React JSX (zero
 * `dangerouslySetInnerHTML`, zero zod).
 */
export function RichTextContent({ nodes, className }: RichTextContentProps) {
  return (
    <div
      className={cn("text-sm leading-relaxed text-muted-foreground", className)}
    >
      {nodes.map((node, idx) => (
        <Fragment key={idx}>{renderRichTextNode(node, String(idx))}</Fragment>
      ))}
    </div>
  );
}
