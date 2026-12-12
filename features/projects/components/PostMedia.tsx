import { ExternalLinkIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { linkDomain } from "../lib/post";

/**
 * A post's image and link preview card, edge to edge: it cancels the post
 * card's own `px-3`.
 */
export function PostMedia({
  title,
  image,
  previewLink,
  href,
  isFirst = false,
}: {
  title: string;
  image: string | null;
  /** The live demo, or else the code; no card without one. */
  previewLink: string | null;
  /** Where the image links to; leave out on the post's own page. */
  href?: string;
  /** The page's largest paint: fetch the image right away. */
  isFirst?: boolean;
}) {
  const picture = (
    <Image
      src={image || "/empty-img.webp"}
      alt={`${title} preview`}
      width={800}
      height={600}
      sizes="(max-width: 768px) 100vw, 640px"
      loading={isFirst ? "eager" : undefined}
      fetchPriority={isFirst ? "high" : undefined}
      className="h-auto w-full object-contain sm:max-h-150"
    />
  );

  return (
    <div className="-mx-3">
      {href ? (
        <Link href={href} className="block bg-muted" tabIndex={-1}>
          {picture}
        </Link>
      ) : (
        <div className="bg-muted">{picture}</div>
      )}

      {previewLink && (
        <a
          href={previewLink}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between gap-3 bg-muted px-3 py-2 transition-colors hover:bg-accent focus-visible:-outline-offset-2"
        >
          <span className="flex min-w-0 flex-col">
            <span
              translate="no"
              className="truncate text-xs text-muted-foreground"
            >
              {linkDomain(previewLink)}
            </span>
            <span className="truncate text-sm font-semibold text-foreground">
              {title}
            </span>
          </span>
          <ExternalLinkIcon className="size-4 shrink-0 text-muted-foreground" />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      )}
    </div>
  );
}
