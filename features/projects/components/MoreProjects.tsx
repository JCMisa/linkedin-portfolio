import { ArrowRightIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { fmt } from "@/components/shared/BarList";
import type { OtherProject } from "../queries";

const counted = (n: number, word: string) =>
  `${fmt(n)} ${word}${n === 1 ? "" : "s"}`;

/** The project page's rail list of other projects. */
export function MoreProjects({ projects }: { projects: OtherProject[] }) {
  if (projects.length === 0) return null;

  return (
    <section
      aria-labelledby="more-projects-heading"
      className="flex flex-col gap-3 rounded-lg bg-card p-4"
    >
      <h2 id="more-projects-heading" className="text-base font-semibold">
        More projects
      </h2>

      <ul className="flex flex-col gap-1">
        {projects.map((p) => (
          <li key={p.id}>
            <Link
              href={`/projects/${p.id}`}
              className="group -mx-2 flex items-center gap-3 rounded-md p-2 transition-colors hover:bg-accent"
            >
              <Image
                src={p.image || "/empty-img.webp"}
                alt=""
                width={80}
                height={56}
                sizes="80px"
                className="h-14 w-20 shrink-0 rounded-md bg-muted object-cover"
              />
              <span className="flex min-w-0 flex-col">
                <span className="line-clamp-2 text-sm font-semibold group-hover:text-primary">
                  {p.title}
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  {counted(p.reactionsCount, "reaction")} ·{" "}
                  {counted(p.commentsCount, "comment")}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <Link
        href="/projects"
        className="flex w-fit items-center gap-1 rounded-sm text-sm font-semibold text-muted-foreground hover:text-primary hover:underline"
      >
        See all projects
        <ArrowRightIcon className="size-4" />
      </Link>
    </section>
  );
}
