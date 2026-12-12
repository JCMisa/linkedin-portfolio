"use client";

import { XIcon } from "lucide-react";
import Image from "next/image";
import { useCallback, useSyncExternalStore, type ReactNode } from "react";
import { Separator } from "@/components/ui/separator";
import { activityVerb, type PostActivity } from "../lib/post";

const storageKey = (projectId: string) => `activity-hidden:${projectId}`;
const listeners = new Set<() => void>();
/** Also kept in memory, for browsers that block storage. */
const dismissed = new Set<string>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function isDismissed(projectId: string) {
  if (dismissed.has(projectId)) return true;
  try {
    return sessionStorage.getItem(storageKey(projectId)) !== null;
  } catch {
    return false;
  }
}

/** Whether the visitor closed a post's activity line, for this tab's session. */
export function useDismissedActivity(projectId: string) {
  const hidden = useSyncExternalStore(
    subscribe,
    () => isDismissed(projectId),
    () => false,
  );
  const dismiss = useCallback(() => {
    dismissed.add(projectId);
    try {
      sessionStorage.setItem(storageKey(projectId), "1");
    } catch {
      // Blocked storage: the in-memory set still hides it
    }
    listeners.forEach((listener) => listener());
  }, [projectId]);
  return [hidden, dismiss] as const;
}

/** "Name likes this" at the top of a post, with a ✕ to hide it. */
export function ActivityLine({
  activity,
  actions,
  onDismiss,
}: {
  activity: PostActivity;
  /** The owner's edit and delete buttons. */
  actions: ReactNode;
  onDismiss: () => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Image
            src={activity.image || "/empty-img.webp"}
            alt=""
            width={24}
            height={24}
            className="size-6 shrink-0 rounded-full object-cover"
          />
          <p className="truncate text-xs text-muted-foreground">
            <span translate="no" className="font-semibold text-foreground">
              {activity.name}
            </span>{" "}
            {activityVerb(activity)}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {actions}
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Hide this activity"
            className="cursor-pointer rounded-full p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <XIcon className="size-4" />
          </button>
        </div>
      </div>
      <Separator />
    </div>
  );
}
