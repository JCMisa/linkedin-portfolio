import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowLeftIcon,
  EyeOffIcon,
  ImageIcon,
  MailIcon,
  MessageCircleIcon,
  SendIcon,
  ThumbsUpIcon,
} from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { KpiTile } from "@/components/shared/KpiTile";
import { PersonAvatar } from "@/components/shared/PersonAvatar";
import { Skeleton } from "@/components/ui/skeleton";
import {
  REACTION_LABELS,
  SHARE_CHANNEL_LABELS,
  type ShareChannel,
} from "@/features/projects/constants";
import { ReactionIcon } from "@/features/projects/components/ReactionIcon";
import { formatDateTime, formatShortDate } from "@/lib/time";
import { cn, plural } from "@/lib/utils";
import {
  ADMIN_TIME_ZONE,
  MEMBER_TABS,
  memberHref,
  usersHref,
  type MemberTab,
} from "../constants";
import type {
  MemberComment,
  MemberProfile,
  MemberReaction,
  MemberShare,
} from "../member-queries";
import { AdminTabs } from "./AdminTabs";
import { CommentDeleteButton } from "./CommentDeleteButton";
import { GrantCalls } from "./GrantCalls";

/** "More…" in the share menu is the phone's own share sheet. */
const channelLabel = (channel: ShareChannel) =>
  channel === "native" ? "Phone share sheet" : SHARE_CHANNEL_LABELS[channel];

/* ------------------------------------------------------------------------ */
/* Header & summary                                                          */
/* ------------------------------------------------------------------------ */

/** Back link, member identity, remaining calls + grant action, and totals. */
export function MemberHeader({ profile }: { profile: MemberProfile }) {
  const inquiries = profile.messages + profile.calls;
  const inquiriesHint =
    inquiries > 0
      ? `${plural(profile.messages, "message")} · ${plural(profile.calls, "call")}`
      : "No messages or calls";

  return (
    <div className="flex flex-col gap-4">
      <Link
        href={usersHref({})}
        className="flex w-fit items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-4" aria-hidden />
        All members
      </Link>

      <div className="flex flex-col gap-4 rounded-lg bg-card p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <PersonAvatar
            name={profile.name}
            src={profile.image}
            className="size-12 sm:size-14"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-2xl font-semibold">
                {profile.name}
              </h1>
              {profile.isOwner && (
                <span className="shrink-0 rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-semibold text-primary">
                  You
                </span>
              )}
            </div>
            <p className="truncate text-sm text-muted-foreground">
              {profile.email}
            </p>
            <p className="text-xs text-muted-foreground">
              Joined{" "}
              <time dateTime={profile.joinedAt.toISOString()}>
                {formatShortDate(profile.joinedAt, ADMIN_TIME_ZONE)}
              </time>
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <span
            className={cn(
              "inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold tabular-nums",
              profile.callsLeft > 0
                ? "bg-muted text-foreground"
                : "bg-warning/15 text-warning",
            )}
          >
            {plural(profile.callsLeft, "call")} left
          </span>
          <GrantCalls userId={profile.id} name={profile.name} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <KpiTile
          icon={MessageCircleIcon}
          label="Comments"
          value={profile.comments}
          hint={
            profile.hiddenComments > 0
              ? `${profile.hiddenComments.toLocaleString("en-US")} hidden`
              : undefined
          }
        />
        <KpiTile
          icon={ThumbsUpIcon}
          label="Reactions"
          value={profile.reactions}
        />
        <KpiTile icon={SendIcon} label="Shares" value={profile.shares} />
        <KpiTile
          icon={MailIcon}
          label="Messages & calls"
          value={inquiries}
          hint={inquiriesHint}
        />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* Tabs                                                                      */
/* ------------------------------------------------------------------------ */

/** URL-driven `?tab=` navigation across comments, reactions, and shares. */
export function MemberTabs({
  userId,
  active,
  counts,
}: {
  userId: number;
  active: MemberTab;
  counts: Record<MemberTab, number>;
}) {
  return (
    <AdminTabs
      ariaLabel="Member activity"
      activeCountTone="soft"
      listClassName="overflow-x-auto"
      items={MEMBER_TABS.map(({ value, label }) => ({
        key: value,
        label,
        href: memberHref(userId, value),
        current: value === active,
        count: counts[value],
      }))}
    />
  );
}

/* ------------------------------------------------------------------------ */
/* Activity row lists                                                        */
/* ------------------------------------------------------------------------ */

export function MemberCommentsRows({
  comments,
  memberName,
  end,
}: {
  comments: MemberComment[];
  memberName: string;
  /** Below the list: loads the next batch (`<ListEnd>`). */
  end?: ReactNode;
}) {
  if (comments.length === 0) {
    return (
      <div className="rounded-lg bg-card">
        <EmptyState
          icon={MessageCircleIcon}
          title="No comments yet"
          description="Comments and replies by this member will show up here."
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="overflow-hidden rounded-lg bg-card">
        <ul className="divide-y">
          {comments.map((c) => (
            <li key={c.id}>
              <article className="flex items-start gap-3 p-3 sm:p-4">
                <div className="min-w-0 flex-1">
                  <p className="text-sm">
                    <span className="text-muted-foreground">
                      {c.isReply ? "Replied on " : "Commented on "}
                    </span>
                    <Link
                      href={`/projects/${c.projectId}`}
                      className="font-semibold wrap-break-word hover:text-primary hover:underline"
                    >
                      {c.projectTitle}
                    </Link>
                    {c.hidden && (
                      <span className="ml-1.5 inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 align-middle text-[11px] font-semibold text-muted-foreground">
                        <EyeOffIcon className="size-3" aria-hidden />
                        Hidden
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    <time dateTime={c.createdAt.toISOString()}>
                      {formatDateTime(c.createdAt, ADMIN_TIME_ZONE)}
                    </time>
                  </p>
                  {c.content && (
                    <p className="mt-1 text-sm wrap-break-word whitespace-pre-line">
                      {c.content}
                    </p>
                  )}
                  {(c.hasImage || c.hasGif) && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                      <ImageIcon className="size-3.5" aria-hidden />
                      {c.hasImage ? "Has an image" : "Has a GIF"}
                    </p>
                  )}
                </div>
                <CommentDeleteButton commentId={c.id} name={memberName} />
              </article>
            </li>
          ))}
        </ul>
      </div>
      {end}
    </div>
  );
}

export function MemberReactionsRows({
  reactions,
  end,
}: {
  reactions: MemberReaction[];
  /** Below the list: loads the next batch (`<ListEnd>`). */
  end?: ReactNode;
}) {
  if (reactions.length === 0) {
    return (
      <div className="rounded-lg bg-card">
        <EmptyState
          icon={ThumbsUpIcon}
          title="No reactions yet"
          description="Reactions this member leaves on projects will show up here."
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="overflow-hidden rounded-lg bg-card">
        <ul className="divide-y">
          {reactions.map((r) => (
            <li key={r.id}>
              <article className="flex items-center gap-3 p-3 sm:p-4">
                <ReactionIcon type={r.type} className="size-6 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm">
                    <span className="font-semibold">
                      {REACTION_LABELS[r.type]}
                    </span>
                    <span className="text-muted-foreground"> on </span>
                    <Link
                      href={`/projects/${r.projectId}`}
                      className="font-semibold wrap-break-word hover:text-primary hover:underline"
                    >
                      {r.projectTitle}
                    </Link>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    <time dateTime={r.createdAt.toISOString()}>
                      {formatDateTime(r.createdAt, ADMIN_TIME_ZONE)}
                    </time>
                  </p>
                </div>
              </article>
            </li>
          ))}
        </ul>
      </div>
      {end}
    </div>
  );
}

export function MemberSharesRows({
  shares,
  end,
}: {
  shares: MemberShare[];
  /** Below the list: loads the next batch (`<ListEnd>`). */
  end?: ReactNode;
}) {
  if (shares.length === 0) {
    return (
      <div className="rounded-lg bg-card">
        <EmptyState
          icon={SendIcon}
          title="No shares yet"
          description="Shares by this member while signed in will show up here."
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="overflow-hidden rounded-lg bg-card">
        <ul className="divide-y">
          {shares.map((s) => (
            <li key={s.id}>
              <article className="flex items-center gap-3 p-3 sm:p-4">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <SendIcon className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm">
                    <span className="text-muted-foreground">Shared </span>
                    <Link
                      href={`/projects/${s.projectId}`}
                      className="font-semibold wrap-break-word hover:text-primary hover:underline"
                    >
                      {s.projectTitle}
                    </Link>
                    <span className="text-muted-foreground">
                      {" "}
                      via {channelLabel(s.channel)}
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    <time dateTime={s.createdAt.toISOString()}>
                      {formatDateTime(s.createdAt, ADMIN_TIME_ZONE)}
                    </time>
                  </p>
                </div>
              </article>
            </li>
          ))}
        </ul>
      </div>
      {end}
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* Loading                                                                   */
/* ------------------------------------------------------------------------ */

/** The member profile page while identity, totals, and activity load. */
export function MemberProfileSkeleton() {
  return (
    <>
      <Skeleton className="h-4 w-24" />
      <div className="flex flex-col gap-4 rounded-lg bg-card p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-center gap-3 sm:gap-4">
          <Skeleton className="size-12 shrink-0 rounded-full sm:size-14" />
          <div className="space-y-2">
            <Skeleton className="h-7 w-44" />
            <Skeleton className="h-4 w-56 max-w-full" />
            <Skeleton className="h-3 w-32" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-6 w-20 rounded-full" />
          <Skeleton className="h-8 w-28 rounded-full" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-28 w-full rounded-lg" />
        ))}
      </div>
      <div className="flex gap-4 border-b pb-2">
        <Skeleton className="h-7 w-24" />
        <Skeleton className="h-7 w-24" />
        <Skeleton className="h-7 w-20" />
      </div>
      <div className="rounded-lg bg-card p-3 sm:p-4">
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="mb-3 h-14 w-full last:mb-0" />
        ))}
      </div>
    </>
  );
}
