import Link from "next/link";
import { StarIcon } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
} from "@/components/ui/carousel";
import ProjectGridCard from "@/features/projects/components/ProjectGridCard";
import { AdminOnly } from "@/features/users/components/AdminOnly";
import { cn } from "@/lib/utils";

interface FeaturedProjectsProps {
  projects: ProjectType[];
}

/**
 * Horizontal drag-scrollable Featured section on /profile, reusing Embla
 * Carousel with a grab cursor and no visible scrollbar. Hidden for visitors
 * when no projects are featured yet; shows a prompt card to the owner.
 */
const FeaturedProjects = ({ projects }: FeaturedProjectsProps) => {
  if (projects.length === 0) {
    return (
      <AdminOnly>
        <section
          aria-labelledby="featured-heading"
          className="w-full rounded-lg bg-card p-4 sm:p-6"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="featured-heading" className="text-xl font-semibold">
              Featured
            </h2>
            <Link
              href="/projects"
              className="text-xs font-semibold text-primary hover:underline"
            >
              Browse projects
            </Link>
          </div>
          <div className="mt-4">
            <EmptyState
              size="compact"
              icon={StarIcon}
              title="No featured projects yet"
              description="Star any project on the home feed or Projects page to feature it here."
            />
          </div>
        </section>
      </AdminOnly>
    );
  }

  return (
    <section
      aria-labelledby="featured-heading"
      className="flex w-full flex-col overflow-hidden rounded-lg bg-card p-4 sm:p-6"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="featured-heading" className="text-xl font-semibold">
          Featured
        </h2>
        <Link
          href="/projects"
          className="text-xs font-semibold text-primary hover:underline"
        >
          View all
        </Link>
      </div>

      {/* Drag (mouse) or swipe (touch) sideways; arrow keys when focused */}
      <Carousel
        opts={{ align: "start", dragFree: true }}
        aria-label="Featured projects, drag sideways for more"
        className={cn(
          "mt-4 w-full",
          projects.length > 1 &&
            "mask-[linear-gradient(to_right,black_85%,transparent)]",
        )}
      >
        <CarouselContent className="no-scrollbar -ml-3 cursor-grab select-none active:cursor-grabbing [&_img]:pointer-events-none">
          {projects.map((project) => (
            <CarouselItem
              key={project.id}
              className="basis-[85%] pl-3 sm:basis-80"
            >
              <ProjectGridCard
                project={project}
                className="border border-border"
              />
            </CarouselItem>
          ))}
        </CarouselContent>
      </Carousel>
    </section>
  );
};

export default FeaturedProjects;
