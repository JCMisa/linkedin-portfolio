"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRightIcon,
  AwardIcon,
  BriefcaseBusinessIcon,
  FileTextIcon,
  LaptopMinimalIcon,
  SearchIcon,
  WrenchIcon,
  type LucideIcon,
} from "lucide-react";
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  SEARCH_PAGES,
  type SearchItem,
  type SearchKind,
} from "@/features/search/constants";
import { useSearchIndex } from "@/features/search/hooks";
import { rankSearch } from "@/features/search/rank";
import { parseSamePageHash, scrollToElementById } from "@/lib/scroll-to-hash";

/** Position of a kind's best match in the ranked list (Infinity if none). */
const rankOf = (ranked: SearchItem[], kind: SearchKind) => {
  const i = ranked.findIndex((item) => item.kind === kind);
  return i === -1 ? Infinity : i;
};

const GROUPS: { kind: SearchKind; heading: string; icon: LucideIcon }[] = [
  { kind: "page", heading: "Pages", icon: FileTextIcon },
  { kind: "project", heading: "Projects", icon: LaptopMinimalIcon },
  { kind: "experience", heading: "Experience", icon: BriefcaseBusinessIcon },
  { kind: "certificate", heading: "Certificates", icon: AwardIcon },
  { kind: "skill", heading: "Skills", icon: WrenchIcon },
];

/** Shown before anything is typed. */
const SUGGESTED_PROJECTS = 4;
/** Per group while typing; "Search all projects" covers the rest. */
const MAX_PER_GROUP = 5;

/** The navbar search (Ctrl+K): pages plus every project, role, certificate and skill. */
export default function SearchPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const index = useSearchIndex(open);
  const typing = query.trim().length > 0;

  const items = [...SEARCH_PAGES, ...(index.data ?? [])];
  const ranked = typing ? rankSearch(items, query) : items;
  const visible = (kind: SearchKind) => {
    const ofKind = ranked.filter((item) => item.kind === kind);
    if (typing) return ofKind.slice(0, MAX_PER_GROUP);
    if (kind === "page") return ofKind;
    if (kind === "project") return ofKind.slice(0, SUGGESTED_PROJECTS);
    return [];
  };
  // While typing, the group holding the best match comes first, so its
  // top row is the one Enter opens
  const groups = typing
    ? [...GROUPS].sort(
        (a, b) => rankOf(ranked, a.kind) - rankOf(ranked, b.kind),
      )
    : GROUPS;

  const go = (href: string) => {
    onOpenChange(false);
    setQuery("");
    const samePageHash = parseSamePageHash(href);
    if (samePageHash) {
      if (window.location.hash !== `#${samePageHash}`) {
        window.history.replaceState(null, "", href);
      }
      window.setTimeout(() => scrollToElementById(samePageHash), 180);
      return;
    }
    router.push(href, href.includes("#") ? { scroll: false } : undefined);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setQuery("");
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="top-4 translate-y-0 gap-0 overflow-hidden p-0 sm:top-[12vh] sm:max-w-xl"
      >
        <DialogTitle className="sr-only">Search the portfolio</DialogTitle>
        <DialogDescription className="sr-only">
          Find pages, projects, experience, certificates and skills.
        </DialogDescription>
        <Command
          // rankSearch() filters and orders; cmdk only handles the keyboard
          shouldFilter={false}
          className="**:[[cmdk-group-heading]]:px-3 **:[[cmdk-group-heading]]:text-xs **:[[cmdk-group-heading]]:font-semibold **:[[cmdk-group-heading]]:text-muted-foreground"
        >
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder="Search projects, skills, certificates…"
            className="h-12 text-base"
          />
          <CommandList className="max-h-[min(28rem,70dvh)] p-1">
            {typing && ranked.length === 0 && !index.isPending && (
              <p className="px-3 py-4 text-center text-sm text-muted-foreground">
                No matches for “{query.trim()}”.
              </p>
            )}

            {groups.map(({ kind, heading, icon }) => {
              const list = visible(kind);
              if (list.length === 0) return null;
              return (
                <CommandGroup
                  key={kind}
                  heading={
                    !typing && kind === "project" ? "Recent projects" : heading
                  }
                >
                  {list.map((item) => (
                    <ResultItem
                      key={`${item.kind}-${item.id}`}
                      // cmdk tracks the highlighted row by this value
                      value={`${item.kind}-${item.id}`}
                      item={item}
                      icon={icon}
                      onSelect={go}
                    />
                  ))}
                </CommandGroup>
              );
            })}

            {/* Index still loading: show where content results will appear */}
            {index.isPending && (
              <div className="space-y-2 p-3" aria-hidden>
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            )}
            {index.isError && (
              <p className="px-3 py-2 text-xs text-muted-foreground">
                Couldn&apos;t load projects and certificates. Pages still work.
              </p>
            )}

            {typing && (
              <CommandGroup heading="More">
                <CommandItem
                  // Always listed, so Enter can run a full-text project search
                  forceMount
                  value={`search-all ${query}`}
                  onSelect={() =>
                    go(`/projects?q=${encodeURIComponent(query.trim())}`)
                  }
                >
                  <SearchIcon className="text-muted-foreground" />
                  <span className="truncate">
                    Search all projects for “{query.trim()}”
                  </span>
                  <ArrowRightIcon className="ml-auto text-muted-foreground" />
                </CommandItem>
              </CommandGroup>
            )}
          </CommandList>
          <div className="hidden items-center gap-4 border-t px-4 py-2 text-xs text-muted-foreground sm:flex">
            <span>
              <Kbd>↑</Kbd> <Kbd>↓</Kbd> to move
            </span>
            <span>
              <Kbd>Enter</Kbd> to open
            </span>
            <span>
              <Kbd>Esc</Kbd> to close
            </span>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

function ResultItem({
  item,
  value,
  icon: Icon,
  onSelect,
}: {
  item: SearchItem;
  value: string;
  icon: LucideIcon;
  onSelect: (href: string) => void;
}) {
  return (
    <CommandItem
      // Identity for keyboard highlight (filtering is rankSearch)
      value={value}
      onSelect={() => onSelect(item.href)}
      className="gap-3 rounded-md px-3 py-2"
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
        <Icon className="size-4" />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-semibold">{item.title}</span>
        {item.subtitle && (
          <span className="truncate text-xs text-muted-foreground">
            {item.subtitle}
          </span>
        )}
      </span>
    </CommandItem>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="rounded border bg-muted px-1.5 py-0.5 font-sans text-[11px] font-medium text-foreground">
      {children}
    </kbd>
  );
}
