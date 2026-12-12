"use client";

import { LoaderCircleIcon, SendIcon } from "lucide-react";
import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@/components/ui/popover";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

/** The list and its brand icons load the first time a menu opens. */
const ShareOptions = dynamic(() => import("./ShareOptions"), {
  loading: () => (
    <div className="flex h-80 items-center justify-center" aria-busy>
      <LoaderCircleIcon className="size-5 animate-spin text-muted-foreground" />
      <span className="sr-only">Loading share options…</span>
    </div>
  ),
});

/** Below this width the menu is a bottom sheet (Tailwind's `sm`). */
const PHONE_QUERY = "(max-width: 639px)";

type Project = { id: string; title: string };

/**
 * The post's "Share" button: a popover, or a bottom sheet on phones, with
 * copy link, the networks and the device's own share sheet.
 */
export function ShareMenu({
  project,
  className,
}: {
  project: Project;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const close = () => setOpen(false);

  const toggle = () => {
    if (!open) setPhone(window.matchMedia(PHONE_QUERY).matches);
    setOpen(!open);
  };

  /** Neither menu has a Radix trigger, so focus is returned by hand. */
  const refocus = (e: Event) => {
    e.preventDefault();
    buttonRef.current?.focus({ preventScroll: true });
  };

  return (
    <>
      <Popover open={open && !phone} onOpenChange={setOpen}>
        <PopoverAnchor asChild>
          <button
            ref={buttonRef}
            type="button"
            onClick={toggle}
            aria-haspopup="dialog"
            aria-expanded={open}
            className={cn(className, open && "text-primary")}
          >
            <SendIcon className="size-5" />
            Share
          </button>
        </PopoverAnchor>
        <PopoverContent
          align="center"
          collisionPadding={8}
          aria-label="Share this project"
          className="w-56 bg-card p-1"
          onCloseAutoFocus={refocus}
          // The button toggles the menu itself
          onInteractOutside={(e) => {
            if (buttonRef.current?.contains(e.target as Node)) {
              e.preventDefault();
            }
          }}
        >
          <ShareOptions project={project} onDone={close} />
        </PopoverContent>
      </Popover>

      <Sheet open={open && phone} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          onCloseAutoFocus={refocus}
          className="no-scrollbar max-h-[85dvh] gap-0 overflow-y-auto rounded-t-lg bg-card pb-3"
        >
          <SheetHeader className="pb-2">
            <SheetTitle>Share</SheetTitle>
            <SheetDescription className="truncate">
              {project.title}
            </SheetDescription>
          </SheetHeader>
          <div className="px-1">
            <ShareOptions project={project} onDone={close} />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
