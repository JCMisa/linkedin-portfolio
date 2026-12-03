import type { ReactionType } from "@/features/projects/constants";
import { activityVerb } from "@/features/projects/lib/post";
import type { ActivityEvent } from "./activity-queries";
import { inboxHref, postHref, usersHref } from "./constants";

/*
 * Words and links for activity rows (client-safe: no zod, no server code).
 * Shared by /admin/activity and, later, the owner's notification bell.
 */

/** The name a row starts with: anonymous shares have nobody to name. */
export const activityWho = (event: ActivityEvent) => event.who ?? "Someone";

/** What follows the name: "loves Portfolio", "sent "A role for you""… */
export function activityText(event: ActivityEvent): string {
  const project = event.project ?? undefined;
  switch (event.kind) {
    case "member":
      return "joined the portfolio";
    case "reaction":
      return activityVerb(
        { kind: "reaction", reaction: event.detail as ReactionType },
        project,
      );
    case "comment":
    case "reply":
    case "share":
      return activityVerb({ kind: event.kind, reaction: null }, project);
    case "message":
      return `sent "${event.detail}"`;
    case "voice":
      return event.detail
        ? `called the voice assistant about ${event.detail.toLowerCase()}`
        : "called the voice assistant";
    case "feedback":
      return `left ${event.detail}-star feedback`;
  }
}

/** Where a row leads: the comment itself, or the admin page that has it. */
export function activityLink(event: ActivityEvent): string {
  switch (event.kind) {
    case "comment":
    case "reply":
      return `/projects/${event.projectId}?comment=${event.id}`;
    case "reaction":
    case "share":
      return postHref(event.projectId!);
    case "message":
    case "voice":
      return inboxHref({ item: { source: event.kind, id: event.id } });
    case "feedback":
      return "/admin/feedback";
    case "member":
      return usersHref({ q: event.who ?? "" });
  }
}
