import ProjectCardSkeleton from "@/features/projects/components/ProjectCardSkeleton";
import {
  PageSkeleton,
  ProfileCardSkeleton,
  SidebarListSkeleton,
  SidebarSkeleton,
} from "@/components/shared/skeletons";

/** Feed: profile rail, posts, activity/certificates rail. */
export default function HomeLoading() {
  return (
    <PageSkeleton className="py-14 lg:px-6 lg:py-18 xl:px-16">
      <div className="relative mx-auto max-w-7xl">
        <div className="fixed hidden w-60 lg:block">
          <ProfileCardSkeleton />
        </div>

        <div className="flex flex-col gap-6 py-5 lg:flex-row lg:gap-4 lg:py-0 lg:pl-64 xl:gap-6 xl:pl-66.25">
          <div className="flex w-full min-w-0 flex-col gap-2 lg:max-w-160">
            <ProjectCardSkeleton />
            <ProjectCardSkeleton />
          </div>

          <SidebarSkeleton
            top={<SidebarListSkeleton rows={2} />}
            className="hidden shrink-0 lg:flex lg:w-70 xl:w-80"
          />
        </div>
      </div>
    </PageSkeleton>
  );
}
