import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { cacheLife } from "next/cache";
import {
  PROJECT_CATEGORY_LABELS,
  type ProjectCategory,
} from "@/features/projects/constants";
import { env } from "@/lib/env";
import { siteConfig, toMetaDescription } from "@/lib/seo";

export const ogImageSize = { width: 1200, height: 630 };
export const ogImageAlt = `${siteConfig.name}, ${siteConfig.jobTitle}`;

// Satori renders outside the DOM, so CSS variables are unavailable here;
// these mirror the light tokens in app/globals.css.
const palette = {
  page: siteConfig.colors.background,
  card: siteConfig.colors.light,
  border: "#e0dfdc",
  text: "#191919",
  muted: "#666666",
  brand: siteConfig.colors.brand,
};

/**
 * The logo as a data URI. Cached: under Cache Components an uncached file
 * read is request-time work, which would make the OG image routes dynamic
 * (rendered on every share) instead of prerendered at build.
 */
async function getLogoDataUri() {
  "use cache";
  cacheLife("max");
  const logo = await readFile(join(process.cwd(), "public/logo.svg"));
  return `data:image/svg+xml;base64,${logo.toString("base64")}`;
}

/**
 * Rewrites Cloudinary URLs to a compact PNG crop so Satori never chokes on
 * WebP, SVG, or multi-megabyte originals.
 */
const MAX_COVER_BYTES = 5 * 1024 * 1024;

/**
 * Restricts OG cover fetches to our own Cloudinary cloud and rewrites to a
 * compact 360x360 JPEG so Satori never fetches arbitrary hosts or oversized PNGs.
 */
function toOgCoverUrl(url: string): string | null {
  const prefix = `https://res.cloudinary.com/${env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME}/image/upload/`;
  if (!url.startsWith(prefix)) return null;
  return url.replace(
    "/image/upload/",
    "/image/upload/f_jpg,q_auto:good,c_fill,g_auto,w_360,h_360/",
  );
}

const SUPPORTED_COVER_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/gif",
]);

/** Fetches a project cover image as a data URI, returning null on failure. */
async function getCoverDataUri(url: string | null): Promise<string | null> {
  "use cache";
  cacheLife("hours");
  if (!url) return null;

  const safeUrl = toOgCoverUrl(url);
  if (!safeUrl) return null;

  try {
    const res = await fetch(safeUrl, {
      redirect: "error",
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const len = Number(res.headers.get("content-length") ?? 0);
    if (len > MAX_COVER_BYTES) return null;
    const type = res.headers.get("content-type")?.split(";")[0]?.trim() ?? "";
    if (!SUPPORTED_COVER_TYPES.has(type)) return null;
    const bytes = Buffer.from(await res.arrayBuffer());
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_COVER_BYTES) {
      return null;
    }
    return `data:${type};base64,${bytes.toString("base64")}`;
  } catch {
    return null;
  }
}

/** 1200x630 PNG social card: logo, name, role and site URL. */
export async function renderOgImage() {
  const logoSrc = await getLogoDataUri();
  const host = new URL(siteConfig.url).host;

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        padding: 48,
        background: palette.page,
      }}
    >
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: palette.card,
          border: `2px solid ${palette.border}`,
          borderRadius: 16,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            gap: 56,
            padding: "0 72px",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- Satori needs <img> */}
          <img src={logoSrc} width={240} height={240} alt="" />
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div
              style={{
                fontSize: 64,
                fontWeight: 700,
                color: palette.text,
                lineHeight: 1.1,
              }}
            >
              {siteConfig.name}
            </div>
            <div style={{ fontSize: 34, color: palette.muted }}>
              {siteConfig.jobTitle}
            </div>
            <div style={{ fontSize: 26, color: palette.muted, marginTop: 12 }}>
              {host}
            </div>
          </div>
        </div>
        <div style={{ height: 14, background: palette.brand }} />
      </div>
    </div>,
    ogImageSize,
  );
}

export interface ProjectOgInput {
  title: string;
  image: string | null;
  category: string | null;
  techStacks: string[] | null;
}

export interface ProjectOgStats {
  reactions: number;
  comments: number;
  replies: number;
  shares: number;
}

function formatCount(n: number, singular: string, plural: string) {
  return `${n.toLocaleString("en-US")} ${n === 1 ? singular : plural}`;
}

function categoryLabel(category: string | null): string | null {
  if (!category) return null;
  return PROJECT_CATEGORY_LABELS[category as ProjectCategory] ?? category;
}

/** 1200x630 PNG share card for an individual project post. */
export async function renderProjectOgImage(
  project: ProjectOgInput,
  stats: ProjectOgStats,
) {
  const [logoSrc, coverSrc] = await Promise.all([
    getLogoDataUri(),
    getCoverDataUri(project.image),
  ]);
  const host = new URL(siteConfig.url).host;
  const cat = categoryLabel(project.category);
  const stack = (project.techStacks ?? []).filter(Boolean);
  const visibleTags = stack.slice(0, 4);
  const extraTags = stack.length - visibleTags.length;
  const totalComments = stats.comments + stats.replies;

  const statItems = [
    formatCount(stats.reactions, "reaction", "reactions"),
    formatCount(totalComments, "comment", "comments"),
    formatCount(stats.shares, "share", "shares"),
  ];

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        padding: 40,
        background: palette.page,
      }}
    >
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: palette.card,
          border: `2px solid ${palette.border}`,
          borderRadius: 16,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 44,
            padding: "44px 52px 36px",
          }}
        >
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              height: "100%",
            }}
          >
            {/* Author / portfolio branding */}
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- Satori needs <img> */}
              <img src={logoSrc} width={52} height={52} alt="" />
              <div style={{ display: "flex", flexDirection: "column" }}>
                <div
                  style={{
                    fontSize: 24,
                    fontWeight: 700,
                    color: palette.text,
                    lineHeight: 1.2,
                  }}
                >
                  {siteConfig.name}
                </div>
                <div style={{ fontSize: 18, color: palette.muted }}>
                  {`${siteConfig.jobTitle} · ${host}`}
                </div>
              </div>
            </div>

            {/* Title + category/tech tags */}
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              {cat && (
                <div style={{ display: "flex" }}>
                  <div
                    style={{
                      fontSize: 18,
                      fontWeight: 700,
                      color: palette.brand,
                      background: "#eef3f8",
                      borderRadius: 999,
                      padding: "6px 16px",
                    }}
                  >
                    {cat}
                  </div>
                </div>
              )}
              <div
                style={{
                  fontSize: 44,
                  fontWeight: 700,
                  color: palette.text,
                  lineHeight: 1.15,
                }}
              >
                {toMetaDescription(project.title, 84)}
              </div>
              {visibleTags.length > 0 && (
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 10,
                  }}
                >
                  {visibleTags.map((tag) => (
                    <div
                      key={tag}
                      style={{
                        fontSize: 18,
                        color: palette.muted,
                        border: `1.5px solid ${palette.border}`,
                        borderRadius: 999,
                        padding: "5px 14px",
                      }}
                    >
                      {tag}
                    </div>
                  ))}
                  {extraTags > 0 && (
                    <div
                      style={{
                        fontSize: 18,
                        color: palette.muted,
                        padding: "5px 8px",
                      }}
                    >
                      {`+${extraTags} more`}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Public engagement summary */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 24,
                fontSize: 20,
                color: palette.muted,
                borderTop: `1.5px solid ${palette.border}`,
                paddingTop: 18,
              }}
            >
              {statItems.map((item, i) => (
                <div
                  key={item}
                  style={{ display: "flex", alignItems: "center", gap: 24 }}
                >
                  {i > 0 && <span>·</span>}
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Project cover image or clean branded fallback */}
          {coverSrc ? (
            <div
              style={{
                width: 360,
                height: 360,
                display: "flex",
                borderRadius: 16,
                overflow: "hidden",
                border: `2px solid ${palette.border}`,
                background: palette.page,
                flexShrink: 0,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- Satori needs <img> */}
              <img
                src={coverSrc}
                width={360}
                height={360}
                style={{ width: 360, height: 360, objectFit: "cover" }}
                alt=""
              />
            </div>
          ) : (
            <div
              style={{
                width: 300,
                height: 360,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 20,
                borderRadius: 16,
                border: `2px solid ${palette.border}`,
                background: palette.page,
                flexShrink: 0,
                padding: 24,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- Satori needs <img> */}
              <img src={logoSrc} width={132} height={132} alt="" />
              <div
                style={{
                  fontSize: 20,
                  fontWeight: 700,
                  color: palette.muted,
                  textAlign: "center",
                }}
              >
                Project Showcase
              </div>
            </div>
          )}
        </div>
        <div style={{ height: 14, background: palette.brand }} />
      </div>
    </div>,
    ogImageSize,
  );
}
