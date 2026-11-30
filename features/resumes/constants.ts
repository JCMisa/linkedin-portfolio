/** zod-free values and helpers, safe to import from client components. */

export const RESUME_TITLE_MAX = 80;
export const RESUMES_MAX = 12;

export type ResumeSource = "upload" | "link";

/** What visitors need to render a resume entry (all public). */
export type PublicResume = {
  id: string;
  slug: string;
  title: string;
  source: ResumeSource;
  url: string;
  isDefault: boolean;
};

/** Counted "open": the viewer for uploaded PDFs, the link itself otherwise. */
export const resumeViewHref = (slug: string) => `/resume/${slug}/view`;
/** Counted download (falls back to opening for links we can't download). */
export const resumeDownloadHref = (slug: string) => `/resume/${slug}/download`;
/** The in-site PDF viewer page (uploaded resumes). */
export const resumeViewerHref = (slug: string) => `/resume/${slug}`;

/**
 * Direct-download URL for a resume, or null when the host gives us no way
 * to force a download (then "Download" just opens the link).
 */
export function resumeDownloadUrl(
  resume: Pick<PublicResume, "url" | "slug">,
): string | null {
  const { url } = resume;
  // Cloudinary: fl_attachment makes the CDN send it as a file download
  if (url.includes("res.cloudinary.com") && url.includes("/upload/")) {
    const name = `John_Carlo_Misa_${resume.slug.replace(/[^a-z0-9_-]/gi, "_")}`;
    return url.replace("/upload/", `/upload/fl_attachment:${name}/`);
  }
  // Google Drive file links: the export endpoint downloads the file
  const drive = url.match(/drive\.google\.com\/file\/d\/([^/?#]+)/);
  if (drive) {
    return `https://drive.google.com/uc?export=download&id=${drive[1]}`;
  }
  return null;
}

export const canDownloadResume = (resume: Pick<PublicResume, "url" | "slug">) =>
  resumeDownloadUrl(resume) !== null;

/** "Business Administration resume" → "business-administration-resume". */
export function slugify(title: string) {
  return (
    title
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "resume"
  );
}
