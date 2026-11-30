import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeftIcon, DownloadIcon, FileTextIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  resumeDownloadHref,
  resumeViewHref,
} from "@/features/resumes/constants";
import { getResumeBySlug, getResumes } from "@/features/resumes/queries";
import { ResumeViewer } from "@/features/resumes/components/ResumeViewer";
import { siteConfig } from "@/lib/seo";

interface ResumePageProps {
  params: Promise<{ slug: string }>;
}

/** Prerender a viewer for every resume (unknown slugs render on demand). */
export async function generateStaticParams() {
  const resumes = await getResumes();
  // Cache Components needs at least one param; an unknown slug 404s
  return resumes.length > 0
    ? resumes.map(({ slug }) => ({ slug }))
    : [{ slug: "resume" }];
}

export async function generateMetadata({
  params,
}: ResumePageProps): Promise<Metadata> {
  const resume = await getResumeBySlug((await params).slug);
  return {
    title: resume ? `${resume.title}` : "Resume",
    description: resume
      ? `${resume.title} of ${siteConfig.name}.`
      : `Resume of ${siteConfig.name}.`,
    // Opened through counted links; keep it out of search results
    robots: { index: false, follow: false },
  };
}

/**
 * In-site viewer for uploaded PDF resumes. Link resumes have nothing to
 * embed, so this page just sends visitors to the link.
 */
export default async function ResumePage({ params }: ResumePageProps) {
  const { slug } = await params;
  const [resume, all] = await Promise.all([
    getResumeBySlug(slug),
    getResumes(),
  ]);
  if (!resume) notFound();
  if (resume.source === "link") redirect(resume.url);

  return (
    <main id="main-content" className="px-4 pt-16 pb-4 md:px-10 lg:px-16">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-3">
        <header className="flex flex-col gap-3 rounded-lg border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <Button variant="ghost" size="icon" asChild>
              <Link href="/profile" aria-label="Back to profile">
                <ArrowLeftIcon />
              </Link>
            </Button>
            <div className="min-w-0">
              <h1 className="truncate text-xl font-semibold">{resume.title}</h1>
              <p className="text-sm text-muted-foreground">{siteConfig.name}</p>
            </div>
          </div>
          <Button asChild className="self-start sm:self-auto">
            <a href={resumeDownloadHref(resume.slug)}>
              <DownloadIcon />
              Download PDF
            </a>
          </Button>
        </header>

        {all.length > 1 && (
          <nav aria-label="Other resumes" className="flex flex-wrap gap-2">
            {all.map((r) => (
              <Button
                key={r.id}
                variant={r.id === resume.id ? "default" : "secondary"}
                size="sm"
                asChild
              >
                <a
                  href={resumeViewHref(r.slug)}
                  aria-current={r.id === resume.id ? "page" : undefined}
                  // Link resumes open their own site
                  {...(r.source === "link" && {
                    target: "_blank",
                    rel: "noopener noreferrer",
                  })}
                >
                  <FileTextIcon />
                  {r.title}
                </a>
              </Button>
            ))}
          </nav>
        )}

        <section
          aria-label={`${resume.title} (PDF)`}
          // A fixed height: the viewer sizes itself once, when it mounts
          className="h-[max(480px,calc(100dvh-13rem))] overflow-hidden rounded-lg border bg-card"
        >
          <ResumeViewer src={resume.url} />
        </section>
      </div>
    </main>
  );
}
