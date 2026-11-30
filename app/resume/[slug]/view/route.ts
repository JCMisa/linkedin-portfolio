import { NextResponse, type NextRequest } from "next/server";
import { resumeViewerHref } from "@/features/resumes/constants";
import { getResumeBySlug } from "@/features/resumes/queries";
import { recordResumeEvent } from "@/features/resumes/record";

/**
 * GET /resume/<slug>/view: counts a view, then opens the resume: uploaded
 * PDFs in the in-site viewer, links at their own URL.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const resume = await getResumeBySlug(slug);
  if (!resume) {
    return NextResponse.redirect(new URL("/profile", req.url), 302);
  }

  await recordResumeEvent(req, resume.id, "view");

  const target =
    resume.source === "upload" ? resumeViewerHref(resume.slug) : resume.url;
  return NextResponse.redirect(new URL(target, req.url), 302);
}
