import { LinkPreview } from "@/components/ui/link-preview";
import { PersonalInfoType } from "@/db/schema";
import { resumeViewHref } from "@/features/resumes/constants";
import { getDefaultResume } from "@/features/resumes/queries";

const ProfileStats = async ({
  personalInfo,
}: {
  personalInfo: PersonalInfoType;
}) => {
  const resume = await getDefaultResume();
  return (
    <div className="flex h-[76px] w-full flex-col items-center justify-center rounded-lg border bg-card p-5">
      <div className="flex w-full flex-col gap-3">
        <div className="flex items-center justify-between">
          <p className="text-xs font-bold">Resume Link</p>
          {resume ? (
            <a
              href={resumeViewHref(resume.slug)}
              {...(resume.source === "link" && {
                target: "_blank",
                rel: "noopener noreferrer",
              })}
              className="text-xs font-semibold text-primary hover:underline"
            >
              {resume.title}
            </a>
          ) : (
            <span className="text-xs text-muted-foreground">Coming soon</span>
          )}
        </div>

        <div className="flex items-center justify-between">
          <p className="text-xs font-bold">GitHub</p>
          <LinkPreview
            url={personalInfo.githubLink || "https://github.com/JCMisa"}
            className="text-xs font-semibold text-primary"
          >
            JCMisa
          </LinkPreview>
        </div>
      </div>
    </div>
  );
};

export default ProfileStats;
