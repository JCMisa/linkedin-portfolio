import { DownloadIcon } from "lucide-react";
import { ResumeMenu } from "@/features/resumes/components/ResumeMenu";
import { getResumes } from "@/features/resumes/queries";

/** Floating resume button for phones (the card button is desktop only). */
export default async function DownloadResumeMobile() {
  const resumes = await getResumes();
  return (
    <ResumeMenu
      resumes={resumes}
      side="top"
      align="start"
      trigger={
        <button
          type="button"
          aria-label="Resumes"
          className="fixed bottom-3 left-3 flex size-10 items-center justify-center rounded-full bg-primary shadow-lg md:hidden"
        >
          <DownloadIcon className="size-4 text-primary-foreground" />
        </button>
      }
    />
  );
}
