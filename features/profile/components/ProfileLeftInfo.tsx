import { Suspense } from "react";
import FeaturedProjects from "./FeaturedProjects";
import { GitHubContribBackdrop } from "./GitHubContribBackdrop";
import ProfileAboutMessage from "./ProfileAboutMessage";
import ProfileAnalytics from "./ProfileAnalytics";
import ProfileBasicInfo from "./ProfileBasicInfo";
import ProfileServices from "./ProfileServices";
import ProfileSkills from "./ProfileSkills";
import ProfileTestimonials from "./ProfileTestimonials";
import FeedbackSection from "@/features/feedback/components/FeedbackSection";
import {
  FeaturedProjectsSkeleton,
  ProfileAnalyticsSkeleton,
} from "./ProfileSkeletons";
import { getPersonalInfo } from "../queries";
import { getCertificatesDashboardStats } from "@/features/certificates/queries";
import { getResumes } from "@/features/resumes/queries";
import {
  getCommentCount,
  getFeaturedProjects,
  getLikeCount,
  getProjectsDashboardStats,
} from "@/features/projects/queries";
import { getUserCount } from "@/features/users/queries";

/**
 * Every read here is cached and tagged, so the whole profile prerenders.
 * The counts and featured projects keep their own Suspense boundaries so a slow
 * refresh of those reads never holds up the rest of the page.
 */
const ProfileLeftInfo = async () => {
  const [personalInfo, resumes, projectStats, certificateStats] =
    await Promise.all([
      getPersonalInfo(),
      getResumes(),
      getProjectsDashboardStats(),
      getCertificatesDashboardStats(),
    ]);

  return (
    <div className="flex w-full min-w-0 flex-col gap-2 rounded-lg py-5 lg:py-0">
      {personalInfo && (
        <ProfileBasicInfo
          personalInfo={personalInfo}
          resumes={resumes}
          projectsCount={projectStats.kpis.projects}
          certificatesCount={certificateStats.kpis.total}
          backdrop={
            <Suspense fallback={null}>
              <GitHubContribBackdrop githubLink={personalInfo.githubLink} />
            </Suspense>
          }
        />
      )}
      <Suspense fallback={<ProfileAnalyticsSkeleton />}>
        <LiveAnalytics />
      </Suspense>
      <ProfileAboutMessage />
      <ProfileServices />
      <Suspense fallback={<FeaturedProjectsSkeleton />}>
        <LiveFeaturedProjects />
      </Suspense>
      <ProfileSkills />
      <ProfileTestimonials />
      <FeedbackSection />
    </div>
  );
};

async function LiveAnalytics() {
  const [numberOfUsers, numberOfPostLikes, numberOfPostComments] =
    await Promise.all([getUserCount(), getLikeCount(), getCommentCount()]);
  return (
    <ProfileAnalytics
      numberOfUsers={numberOfUsers}
      numberOfPostLikes={numberOfPostLikes}
      numberOfPostComments={numberOfPostComments}
    />
  );
}

async function LiveFeaturedProjects() {
  const featured = await getFeaturedProjects(10);
  return <FeaturedProjects projects={featured} />;
}

export default ProfileLeftInfo;
