import { CalendarIcon, GlobeIcon, TagIcon } from "lucide-react";
import { FaGithub } from "react-icons/fa";
import { Button } from "@/components/ui/button";
import type { ProjectsType } from "@/db/schema";
import { PROJECT_CATEGORY_LABELS, type ProjectCategory } from "../constants";

/** The project page's facts: links, category, date and tech stack. */
export function AboutProject({ project }: { project: ProjectsType }) {
  const { liveLink, githubLink, category } = project;
  const techStacks = project.techStacks ?? [];
  const posted = new Date(project.createdAt);

  return (
    <section
      aria-labelledby="about-project-heading"
      className="flex flex-col gap-4 rounded-lg bg-card p-4 sm:p-6"
    >
      <h2 id="about-project-heading" className="text-base font-semibold">
        About this project
      </h2>

      {(liveLink || githubLink) && (
        <div className="flex flex-col gap-2">
          {liveLink && (
            <Button asChild>
              <a href={liveLink} target="_blank" rel="noopener noreferrer">
                <GlobeIcon />
                Live demo
              </a>
            </Button>
          )}
          {githubLink && (
            <Button asChild variant="outline">
              <a href={githubLink} target="_blank" rel="noopener noreferrer">
                <FaGithub />
                Source code
              </a>
            </Button>
          )}
        </div>
      )}

      <dl className="flex flex-col gap-2 text-sm text-muted-foreground">
        <div className="flex items-center gap-2">
          <dt>
            <TagIcon className="size-4" />
            <span className="sr-only">Category</span>
          </dt>
          <dd>
            {PROJECT_CATEGORY_LABELS[category as ProjectCategory] ??
              PROJECT_CATEGORY_LABELS.others}
          </dd>
        </div>
        <div className="flex items-center gap-2">
          <dt>
            <CalendarIcon className="size-4" />
            <span className="sr-only">Posted</span>
          </dt>
          <dd>
            Posted{" "}
            <time dateTime={posted.toISOString()}>
              {posted.toLocaleDateString("en-US", {
                month: "long",
                day: "numeric",
                year: "numeric",
                timeZone: "Asia/Manila",
              })}
            </time>
          </dd>
        </div>
      </dl>

      {techStacks.length > 0 && (
        <ul aria-label="Tech stack" className="flex flex-wrap gap-2">
          {techStacks.map((tech) => (
            <li
              key={tech}
              translate="no"
              className="max-w-full truncate rounded-md border bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground"
            >
              {tech}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
