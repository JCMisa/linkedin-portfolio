"use client";

import { useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { SettingsIcon } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { AdminOnly } from "@/features/users/components/AdminOnly";
import type { PublicResume } from "../constants";
import { ResumeList } from "./ResumeList";

// Owner-only editor: loaded when opened, never for visitors
const ResumesEditorDialog = dynamic(() => import("./ResumesEditorDialog"));

/**
 * The "Resume" popover: View / Download for each resume, plus "Manage
 * resumes" for the owner. `trigger` is the button that opens it.
 */
export function ResumeMenu({
  resumes,
  trigger,
  align = "end",
  side,
}: {
  resumes: PublicResume[];
  trigger: ReactNode;
  align?: "start" | "center" | "end";
  side?: "top" | "bottom";
}) {
  const [editing, setEditing] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <Popover open={menuOpen} onOpenChange={setMenuOpen}>
        <PopoverTrigger asChild>{trigger}</PopoverTrigger>
        <PopoverContent
          align={align}
          side={side}
          className="w-[min(22rem,calc(100vw-2rem))] p-3"
        >
          <p className="px-1 pb-1 text-sm font-semibold">Resumes</p>
          <ResumeList resumes={resumes} />
          <AdminOnly>
            <Separator className="my-2" />
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setEditing(true);
              }}
              className="flex w-full items-center gap-2 rounded-md px-1 py-1.5 text-left text-sm font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <SettingsIcon className="size-4" />
              Manage resumes
            </button>
          </AdminOnly>
        </PopoverContent>
      </Popover>
      {editing && (
        <ResumesEditorDialog
          open={editing}
          onOpenChange={setEditing}
          resumes={resumes}
        />
      )}
    </>
  );
}
