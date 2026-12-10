"use client";

import { useMemo } from "react";
import Link from "next/link";
import { RichTextContent } from "@/components/shared/RichTextContent";
import {
  normalizeRichTextHtml,
  parseAndSanitizeRichText,
  richTextToPlainText,
} from "@/lib/rich-text";
import { hashtag } from "../lib/post";
import { ClampedText } from "./ClampedText";

/** A post's text: the title first, the description, then the tech hashtags. */
export function PostCaption({
  title,
  description,
  techStacks,
  titleId,
  headingLevel: Heading = "h2",
  href,
  clamp = false,
}: {
  title: string;
  description: string | null;
  techStacks: string[] | null;
  titleId: string;
  /** "h1" where the post is the page. */
  headingLevel?: "h1" | "h2";
  /** Where the title links to; leave out on the post's own page. */
  href?: string;
  /** Cut to three lines with "…more", as in the feed. */
  clamp?: boolean;
}) {
  const plainCollapsed = useMemo(() => {
    if (!description) return "";
    return richTextToPlainText(description).replace(/\n\s*\n/g, "\n");
  }, [description]);

  const richNodes = useMemo(() => {
    if (!description || !plainCollapsed) return [];
    return parseAndSanitizeRichText(normalizeRichTextHtml(description));
  }, [description, plainCollapsed]);

  const hasDescription = plainCollapsed.length > 0 && richNodes.length > 0;

  const text = (expanded: boolean) => (
    <>
      <Heading id={titleId} className="font-semibold text-foreground">
        {href ? (
          <Link href={href} className="hover:text-primary hover:underline">
            {title}
          </Link>
        ) : (
          title
        )}
      </Heading>
      {hasDescription &&
        (expanded ? (
          <RichTextContent
            nodes={richNodes}
            className="mt-1 leading-normal text-foreground"
          />
        ) : (
          <p className="whitespace-pre-wrap">{plainCollapsed}</p>
        ))}
    </>
  );

  return (
    <div className="flex flex-col gap-1">
      {clamp ? (
        <ClampedText as="div" className="whitespace-normal">
          {text}
        </ClampedText>
      ) : (
        <div className="text-sm break-words">{text(true)}</div>
      )}

      {techStacks && techStacks.length > 0 && (
        <ul aria-label="Tech stack" className="flex flex-wrap gap-x-1.5">
          {techStacks.map((tech) => (
            <li key={tech} translate="no" className="max-w-full">
              <Link
                href={`/projects?q=${encodeURIComponent(tech)}`}
                prefetch={false}
                className="block truncate text-sm font-semibold text-primary hover:underline"
              >
                {hashtag(tech)}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
