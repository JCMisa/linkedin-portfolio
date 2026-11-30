import {
  DownloadIcon,
  ExternalLinkIcon,
  EyeIcon,
  FileTextIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  canDownloadResume,
  resumeDownloadHref,
  resumeViewHref,
  type PublicResume,
} from "../constants";

/**
 * Each resume with View and Download. Uploaded PDFs open in the in-site
 * viewer; links open in a new tab. Both go through counted routes.
 */
export function ResumeList({ resumes }: { resumes: PublicResume[] }) {
  if (resumes.length === 0) {
    return (
      <p className="px-1 py-2 text-sm text-muted-foreground">No resumes yet.</p>
    );
  }

  return (
    <ul className="flex flex-col">
      {resumes.map((resume) => {
        const isLink = resume.source === "link";
        const external = { target: "_blank", rel: "noopener noreferrer" };
        return (
          <li
            key={resume.id}
            className="flex items-center gap-3 border-b py-2 last:border-b-0"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary">
              <FileTextIcon className="size-4" />
            </span>
            <span className="min-w-0 flex-1 truncate text-sm font-semibold">
              {resume.title}
            </span>
            <div className="flex shrink-0 gap-1">
              <Button variant="ghost" size="sm" asChild>
                <a
                  href={resumeViewHref(resume.slug)}
                  aria-label={`View ${resume.title}`}
                  {...(isLink && external)}
                >
                  {isLink ? <ExternalLinkIcon /> : <EyeIcon />}
                  {isLink ? "Open" : "View"}
                </a>
              </Button>
              {canDownloadResume(resume) && (
                <Button variant="outline" size="sm" asChild>
                  <a
                    href={resumeDownloadHref(resume.slug)}
                    aria-label={`Download ${resume.title}`}
                  >
                    <DownloadIcon />
                    <span className="sr-only sm:not-sr-only">Download</span>
                  </a>
                </Button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
