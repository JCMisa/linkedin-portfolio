"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { SearchIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useIsClient } from "@/hooks/use-is-client";

// cmdk and the palette only load once search is first opened
const SearchPalette = dynamic(() => import("./SearchPalette"));

/**
 * LinkedIn-style navbar search box. Clicking it, or pressing Ctrl+K (⌘K on
 * a Mac), opens the site-wide search palette.
 */
export default function SearchDialog({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  // Mounted on first open, then kept so reopening is instant
  const [loaded, setLoaded] = useState(false);
  const isClient = useIsClient();
  const isMac = isClient && /Mac|iPhone|iPad/.test(navigator.userAgent);

  const show = () => {
    setLoaded(true);
    setOpen(true);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault(); // browsers bind Ctrl+K to their own search
        setLoaded(true);
        setOpen((wasOpen) => !wasOpen);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={show}
        aria-haspopup="dialog"
        aria-keyshortcuts={isMac ? "Meta+K" : "Control+K"}
        className={cn(
          "flex h-8.5 min-w-0 cursor-text items-center gap-2 rounded-full border border-input bg-card px-3 text-sm text-muted-foreground transition-colors hover:border-foreground/60",
          className,
        )}
      >
        <SearchIcon className="size-4 shrink-0 text-foreground" aria-hidden />
        <span className="truncate">Search</span>
        {isClient && (
          <kbd
            aria-hidden
            className="ml-auto hidden shrink-0 rounded border bg-muted px-1.5 py-0.5 font-sans text-[11px] font-medium lg:inline"
          >
            {isMac ? "⌘K" : "Ctrl K"}
          </kbd>
        )}
      </button>
      {loaded && <SearchPalette open={open} onOpenChange={setOpen} />}
    </>
  );
}
