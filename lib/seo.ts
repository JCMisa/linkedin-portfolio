import type { Metadata } from "next";
import { env } from "@/lib/env";
import { richTextToPlainText } from "@/lib/rich-text";

/** Site-wide identity used by metadata, JSON-LD, the manifest and OG images. */
export const siteConfig = {
  name: "John Carlo Misa",
  brandName: "JCM Portfolio",
  shortName: "JCM",
  alternateNames: [
    "JCM",
    "JCM Portfolio",
    "John Carlo S. Misa",
    "JCMisa",
  ] as const,
  title: "JCM Portfolio | John Carlo Misa — Full-stack Developer",
  description:
    "JCM Portfolio — official portfolio of John Carlo Misa (JCM), a full-stack developer from the Philippines building web, mobile, and AI apps with Next.js & AWS.",
  keywords: [
    "JCM",
    "JCM Portfolio",
    "John Carlo Misa",
    "John Carlo S. Misa",
    "JCMisa",
    "full-stack developer Philippines",
    "Next.js developer",
    "AI web developer",
    "software engineer portfolio",
  ] as const,
  jobTitle: "Full-stack Developer",
  url: env.NEXT_PUBLIC_SITE_URL,
  locale: "en_US",
  twitter: "@jcmisa_dev",
  location: {
    locality: "San Pablo City",
    region: "Laguna",
    country: "PH",
  },
  links: {
    linkedin: "https://www.linkedin.com/in/john-carlo-misa-80a1b5208",
    github: "https://github.com/JCMisa",
  },
  /**
   * Browser chrome colors. <meta name="theme-color"> and the web manifest
   * need literal colors (no CSS variables), so these mirror --card and
   * --background in app/globals.css. Keep them in sync.
   */
  colors: {
    light: "#ffffff",
    dark: "#1b1f23",
    background: "#f4f2ee",
    /** Logo color (public/logo.svg, the default accent), used by the OG image. */
    brand: "#0a66c2",
  },
} as const;

interface PageMetadataInput {
  /** Page title; the root template appends " | John Carlo Misa". */
  title: string;
  /** Aim for 150-160 characters (Google truncates longer snippets). */
  description: string;
  /** Path from the site root, e.g. "/projects". Used for canonical + og:url. */
  path: string;
  keywords?: string[];
  /** Overrides the generated /opengraph-image (e.g. a project screenshot). */
  image?: { url: string; alt: string };
  /** True when the route defines its own colocated opengraph-image / twitter-image files. */
  routeImage?: boolean;
  type?: "website" | "profile" | "article";
}

/**
 * Per-page metadata. Shared defaults (metadataBase, robots, authors, icons,
 * manifest) live in the root layout; this only sets what differs per page.
 */
export function pageMetadata({
  title,
  description,
  path,
  keywords,
  image,
  routeImage = false,
  type = "website",
}: PageMetadataInput): Metadata {
  const socialTitle = `${title} | ${siteConfig.name}`;
  // A page-level openGraph/twitter object replaces the parent's, including the
  // root's file-based images, so routes without colocated image files fall back
  // to the root cards explicitly while routes with `routeImage` let Next.js wire
  // their colocated opengraph-image/twitter-image files.
  const ogImages = routeImage
    ? undefined
    : [image ?? defaultImage("/opengraph-image")];
  const twitterImages = routeImage
    ? undefined
    : [image ?? defaultImage("/twitter-image")];

  return {
    title,
    description,
    keywords,
    alternates: { canonical: path },
    openGraph: {
      type,
      url: path,
      title: socialTitle,
      description,
      siteName: siteConfig.brandName,
      locale: siteConfig.locale,
      ...(ogImages ? { images: ogImages } : {}),
    },
    twitter: {
      card: "summary_large_image",
      site: siteConfig.twitter,
      creator: siteConfig.twitter,
      title: socialTitle,
      description,
      ...(twitterImages ? { images: twitterImages } : {}),
    },
  };
}

/** The branded 1200x630 card from app/opengraph-image.tsx / twitter-image.tsx. */
function defaultImage(path: "/opengraph-image" | "/twitter-image") {
  return {
    url: path,
    width: 1200,
    height: 630,
    alt: `${siteConfig.name}, ${siteConfig.jobTitle}`,
    type: "image/png",
  };
}

/** Clamp text for meta descriptions without cutting a word in half. */
export function toMetaDescription(text: string | null | undefined, max = 160) {
  const clean = (text ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
}

/** schema.org Person, rendered as JSON-LD on the home and profile pages. */
export function personJsonLd(image?: string | null) {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: siteConfig.name,
    alternateName: [...siteConfig.alternateNames],
    url: siteConfig.url,
    description: siteConfig.description,
    jobTitle: siteConfig.jobTitle,
    image: image || `${siteConfig.url}/icons/icon-512.png`,
    knowsAbout: [
      "Next.js",
      "TypeScript",
      "React",
      "AI Engineering",
      "AWS",
      "PostgreSQL",
      "Node.js",
      "Full-stack Web Development",
    ],
    address: {
      "@type": "PostalAddress",
      addressLocality: siteConfig.location.locality,
      addressRegion: siteConfig.location.region,
      addressCountry: siteConfig.location.country,
    },
    sameAs: [siteConfig.links.linkedin, siteConfig.links.github],
  };
}

/** schema.org WebSite, used by Google for site-name branding ("JCM Portfolio") and SearchAction. */
export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: siteConfig.brandName,
    alternateName: [siteConfig.shortName, siteConfig.name],
    url: siteConfig.url,
    description: siteConfig.description,
    inLanguage: "en-US",
    author: {
      "@type": "Person",
      name: siteConfig.name,
      url: siteConfig.url,
    },
    potentialAction: {
      "@type": "SearchAction",
      target: `${siteConfig.url}/projects?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
}

/**
 * schema.org SocialMediaPosting for a project page, with the same public
 * counts the page shows.
 */
export function projectPostJsonLd({
  project,
  authorImage,
  counts,
}: {
  project: {
    id: string;
    title: string;
    description: string | null;
    image: string | null;
    techStacks: string[] | null;
    createdAt: Date;
    updatedAt: Date;
  };
  authorImage?: string | null;
  counts: {
    reactions: number;
    comments: number;
    replies: number;
    shares: number;
  };
}) {
  const url = `${siteConfig.url}/projects/${project.id}`;
  const { "@context": _context, ...author } = personJsonLd(authorImage);
  const comments = counts.comments + counts.replies;
  const interactions = [
    ["LikeAction", counts.reactions],
    ["CommentAction", comments],
    ["ShareAction", counts.shares],
  ] as const;

  const plainDescription = project.description
    ? richTextToPlainText(project.description)
    : "";

  return {
    "@context": "https://schema.org",
    "@type": "SocialMediaPosting",
    "@id": url,
    url,
    mainEntityOfPage: url,
    headline: toMetaDescription(project.title, 110),
    text: plainDescription || project.title,
    image: project.image || `${siteConfig.url}/opengraph-image`,
    datePublished: new Date(project.createdAt).toISOString(),
    dateModified: new Date(project.updatedAt).toISOString(),
    keywords: project.techStacks?.join(", ") || undefined,
    author,
    commentCount: comments,
    interactionStatistic: interactions.map(([action, count]) => ({
      "@type": "InteractionCounter",
      interactionType: `https://schema.org/${action}`,
      userInteractionCount: count,
    })),
  };
}
