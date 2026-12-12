"use client";

import {
  ExternalLinkIcon,
  EyeIcon,
  LinkIcon,
  MoreHorizontalIcon,
} from "lucide-react";
import Link from "next/link";
import { useLayoutEffect, useState } from "react";
import { FaGithub } from "react-icons/fa";
import { toast } from "sonner";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useRecordShare } from "../hooks";

const itemClass =
  "flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-semibold text-foreground transition-colors hover:bg-accent focus-visible:-outline-offset-2 [&>svg]:size-4 [&>svg]:shrink-0";

/** A post's ⋯ menu: open the project, copy its link, GitHub and live demo. */
export function PostMenu({
  project,
  onProjectPage = false,
}: {
  project: {
    id: string;
    title: string;
    githubLink: string | null;
    liveLink: string | null;
  };
  /** Leaves out "Open project" on the project's own page. */
  onProjectPage?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const record = useRecordShare(project.id);
  // Pages are kept alive when you navigate away (Activity): close the menu
  useLayoutEffect(() => () => setOpen(false), []);

  const copy = async () => {
    setOpen(false);
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/projects/${project.id}`,
      );
    } catch {
      toast.error("Couldn't copy the link.");
      return;
    }
    record("copy");
    toast.success("Link copied.");
  };

  const external = [
    { label: "GitHub", href: project.githubLink, icon: <FaGithub /> },
    { label: "Live demo", href: project.liveLink, icon: <ExternalLinkIcon /> },
  ];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={`More options for ${project.title}`}
        className="shrink-0 cursor-pointer rounded-full p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      >
        <MoreHorizontalIcon className="size-5" />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-48 bg-card p-1">
        {!onProjectPage && (
          <Link href={`/projects/${project.id}`} className={itemClass}>
            <EyeIcon /> Open project
          </Link>
        )}
        <button type="button" onClick={copy} className={itemClass}>
          <LinkIcon /> Copy link
        </button>
        {external.map(
          ({ label, href, icon }) =>
            href && (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
                className={itemClass}
              >
                {icon} {label}
              </a>
            ),
        )}
      </PopoverContent>
    </Popover>
  );
}
