"use client";

import { useRef } from "react";
import Image from "next/image";
import {
  BrainCircuitIcon,
  LayoutDashboardIcon,
  PaletteIcon,
  SearchIcon,
  UserIcon,
  XIcon,
} from "lucide-react";
import type { PersonalInfoType } from "@/db/schema";
import { cn } from "@/lib/utils";
import { PROJECT_CATEGORY_LABELS, type ProjectCategory } from "../constants";

const categorizations = [
  {
    key: "software" as const,
    title: PROJECT_CATEGORY_LABELS.software,
    short: "Software",
    icon: BrainCircuitIcon,
    iconClass: "text-success",
  },
  {
    key: "virtual" as const,
    title: PROJECT_CATEGORY_LABELS.virtual,
    short: "Design",
    icon: PaletteIcon,
    iconClass: "text-primary",
  },
  {
    key: "others" as const,
    title: PROJECT_CATEGORY_LABELS.others,
    short: "Others",
    icon: LayoutDashboardIcon,
    iconClass: "text-warning",
  },
];

interface Props {
  search: string;
  setSearch: (value: string) => void;
  category: ProjectCategory | null;
  setCategory: (value: ProjectCategory | null) => void;
  personalInfo?: PersonalInfoType;
}

/**
 * LinkedIn "Start a post" card: avatar + pill search box, then the category
 * filters spread evenly across the full width like Video / Photo / Article.
 */
export default function ProjectSearchFilter({
  search,
  setSearch,
  category,
  setCategory,
  personalInfo,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="@container flex w-full flex-col rounded-lg bg-card px-4 pt-3 pb-1">
      {/* Search */}
      <div className="flex w-full items-center gap-2">
        {personalInfo &&
          (personalInfo.profileImg ? (
            <Image
              src={personalInfo.profileImg}
              alt=""
              width={48}
              height={48}
              className="size-12 shrink-0 rounded-full object-cover"
              draggable={false}
            />
          ) : (
            <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-muted">
              <UserIcon className="size-4 text-muted-foreground" />
            </div>
          ))}

        <div className="relative flex h-12 min-w-0 flex-1 items-center rounded-full border border-input transition-colors focus-within:border-foreground hover:bg-accent focus-within:hover:bg-transparent">
          <SearchIcon
            aria-hidden
            className="pointer-events-none ml-4 size-4 shrink-0 text-muted-foreground"
          />
          <input
            ref={inputRef}
            type="search"
            enterKeyHint="search"
            placeholder="Search projects or tech"
            aria-label="Search projects"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && search) {
                e.preventDefault();
                setSearch("");
              }
            }}
            // Native clear buttons differ per browser; ours is below
            className="h-full min-w-0 flex-1 cursor-text bg-transparent px-3 text-sm font-semibold outline-none placeholder:font-semibold placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:appearance-none"
          />
          {search && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setSearch("");
                inputRef.current?.focus();
              }}
              className="mr-2 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <XIcon className="size-4" />
            </button>
          )}
        </div>
      </div>

      {/* Category filters span the full width; full names once the card is wide enough */}
      <div role="group" aria-label="Filter by category" className="mt-1 flex">
        {categorizations.map((c) => {
          const Icon = c.icon;
          const active = category === c.key;
          return (
            <button
              key={c.key}
              type="button"
              aria-pressed={active}
              title={active ? "Show all categories" : `Only ${c.title}`}
              onClick={() => setCategory(active ? null : c.key)}
              className={cn(
                "relative flex h-12 min-w-0 flex-auto cursor-pointer items-center justify-center gap-2 rounded-md px-2 text-sm font-semibold transition-colors",
                active
                  ? "bg-primary-soft text-primary"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              <Icon
                aria-hidden
                className={cn("size-5 shrink-0", !active && c.iconClass)}
              />
              <span className="truncate @md:hidden">{c.short}</span>
              <span className="hidden truncate @md:inline">{c.title}</span>
              {active && (
                <span
                  aria-hidden
                  className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-primary"
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
