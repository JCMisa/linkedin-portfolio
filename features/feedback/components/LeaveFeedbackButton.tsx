"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useUser } from "@clerk/nextjs";
import { MessageSquarePlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FEEDBACK_STATUS_COPY } from "../constants";
import { useMyFeedback } from "../hooks";
import { signInHref } from "@/lib/sign-in-href";

// The form (react-hook-form + zod) loads only when someone opens it
const FeedbackDialog = dynamic(() => import("./FeedbackDialog"));

/**
 * "Leave feedback" for visitors. Signed out: a sign-in link that returns
 * here. Signed in: opens the form, prefilled with their entry and status.
 */
export function LeaveFeedbackButton() {
  const { isSignedIn, isLoaded } = useUser();
  const [open, setOpen] = useState(false);
  const { data: existing, isLoading } = useMyFeedback();

  if (!isLoaded || !isSignedIn) {
    return (
      <Button variant="outline" size="sm" asChild>
        <Link href={signInHref("/profile#feedback")}>
          <MessageSquarePlusIcon />
          Sign in to leave feedback
        </Link>
      </Button>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {existing && (
        <span className="text-xs text-muted-foreground">
          Yours: {FEEDBACK_STATUS_COPY[existing.status].label}
        </span>
      )}
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        disabled={isLoading}
      >
        <MessageSquarePlusIcon />
        {existing ? "Edit your feedback" : "Leave feedback"}
      </Button>
      {open && (
        <FeedbackDialog
          open={open}
          onOpenChange={setOpen}
          existing={existing ?? null}
        />
      )}
    </div>
  );
}
