"use client";

import { useId, useState } from "react";
import dynamic from "next/dynamic";
import { ChevronDownIcon, LanguagesIcon } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { useTranslationState } from "../lib/store";

/** Downloaded when a language menu is first opened. */
const LanguagePanel = dynamic(() => import("./LanguagePanel"), {
  ssr: false,
  loading: () => <p className="text-sm text-muted-foreground">Loading…</p>,
});

/** A dot on the icon while the page is translated. */
function LanguageIcon({ className }: { className: string }) {
  const { active } = useTranslationState();
  return (
    <span className="relative flex">
      <LanguagesIcon className={className} />
      {active && (
        <span className="absolute -top-0.5 -right-1 size-2 rounded-full bg-primary" />
      )}
    </span>
  );
}

/**
 * The language button. `nav` is the desktop navbar item (icon over a
 * "Language" label); `sheet` is the row in the ☰ menu, which opens the
 * list in place.
 */
export function LanguageMenu({
  variant,
  className,
}: {
  variant: "nav" | "sheet";
  className?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const panelId = useId();

  if (variant === "sheet") {
    return (
      <div className={cn("space-y-2", className)}>
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={panelId}
          onClick={() => setExpanded((open) => !open)}
          className="flex w-full cursor-pointer items-center gap-4 rounded-lg p-2 transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          <LanguageIcon className="size-5" />
          <span className="flex-1 text-left text-base">Language</span>
          <ChevronDownIcon
            className={cn(
              "size-4 transition-transform",
              expanded && "rotate-180",
            )}
          />
        </button>
        <div id={panelId} hidden={!expanded} className="pl-9">
          {expanded && <LanguagePanel />}
        </div>
      </div>
    );
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Language"
          className={cn("cursor-pointer", className)}
        >
          <LanguageIcon className="size-6" />
          <span aria-hidden className="hidden text-xs leading-none xl:inline">
            Language
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 space-y-2 bg-card p-3">
        <p className="px-2 text-sm font-semibold">Language</p>
        <LanguagePanel />
      </PopoverContent>
    </Popover>
  );
}
