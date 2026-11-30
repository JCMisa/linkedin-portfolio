import { NextResponse, type NextRequest } from "next/server";
import { resumeDownloadUrl } from "@/features/resumes/constants";
import { getResumeBySlug } from "@/features/resumes/queries";
import { recordResumeEvent } from "@/features/resumes/record";

/**
 * GET /resume/<slug>/download: counts a download, then sends the file as a
 * download (Cloudinary uploads and Google Drive links). Other links can't be
 * forced to download, so they open instead.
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

  await recordResumeEvent(req, resume.id, "download");

  const target = resumeDownloadUrl(resume) ?? resume.url;
  return NextResponse.redirect(new URL(target, req.url), 302);
}
