"use client";

import { EarthIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import type { PersonalInfoType, ProjectsType } from "@/db/schema";
import { useNow } from "@/hooks/use-now";
import { timeAgo } from "@/lib/time";

/** A post's author header: avatar, name, headline and age. */
export function PostAuthor({
  personalInfo,
  createdAt,
  actions,
}: {
  personalInfo: PersonalInfoType | null;
  createdAt: ProjectsType["createdAt"];
  /** The buttons on the right (owner controls, post menu). */
  actions?: ReactNode;
}) {
  const now = useNow();

  return (
    <div className="flex items-start justify-between gap-2">
      <div className="flex min-w-0 items-start gap-2">
        <Image
          src={personalInfo?.profileImg || "/empty-img.webp"}
          alt=""
          width={48}
          height={48}
          className="size-12 flex-none rounded-full object-cover"
        />
        <div className="flex min-w-0 flex-col">
          <Link
            href="/profile"
            translate="no"
            className="w-fit max-w-full truncate text-sm font-semibold text-foreground hover:text-primary hover:underline"
          >
            {personalInfo?.name ?? "Profile"}
          </Link>
          <p className="truncate text-xs text-muted-foreground">
            {personalInfo?.industryRole}
          </p>
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            {now && (
              <>
                <time dateTime={new Date(createdAt).toISOString()}>
                  {timeAgo(createdAt, now)}
                </time>
                <span aria-hidden>·</span>
              </>
            )}
            <EarthIcon className="size-3.5" />
            <span className="sr-only">Public</span>
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">{actions}</div>
    </div>
  );
}
