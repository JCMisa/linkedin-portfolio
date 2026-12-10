import type { ReactNode } from "react";
import Form from "next/form";
import Link from "next/link";
import {
  EyeOffIcon,
  MessageCircleIcon,
  SearchIcon,
  UsersIcon,
} from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { PersonAvatar } from "@/components/shared/PersonAvatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  ADMIN_TIME_ZONE,
  MEMBER_FILTERS,
  USER_VIEWS,
  memberHref,
  usersHref,
  type MemberFilter,
  type UsersParams,
} from "../constants";
import type { AdminComment, Member } from "../users-queries";
import { CommentDeleteButton } from "./CommentDeleteButton";
import { GrantCalls } from "./GrantCalls";

const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: ADMIN_TIME_ZONE,
});

/* ------------------------------------------------------------------------ */
/* Tabs and search                                                           */
/* ------------------------------------------------------------------------ */

export function UsersTabs({ active }: { active: UsersParams["view"] }) {
  return (
    <nav aria-label="Users view" className="border-b">
      <ul className="-mb-px flex gap-1">
        {USER_VIEWS.map(({ value, label }) => {
          const current = value === active;
          return (
            <li key={value}>
              <Link
                href={usersHref({ view: value })}
                aria-current={current ? "page" : undefined}
                scroll={false}
                className={cn(
                  "block border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors",
                  current
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** A GET form: the search lives in the URL and works without client code. */
export function UsersSearch({ params }: { params: UsersParams }) {
  const members = params.view === "members";
  const label = members
    ? "Search by name or email"
    : "Search comments or authors";

  return (
    <Form
      action="/admin/users"
      scroll={false}
      role="search"
      className="flex gap-2"
    >
      {!members && <input type="hidden" name="view" value="comments" />}
      {members && params.filter !== "all" && (
        <input type="hidden" name="filter" value={params.filter} />
      )}
      <div className="relative min-w-0 flex-1 sm:max-w-sm">
        <SearchIcon
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          // Remount so the box follows the URL (e.g. after "Clear")
          key={`${params.view}:${params.q}`}
          type="search"
          name="q"
          defaultValue={params.q}
          maxLength={100}
          placeholder={label}
          aria-label={label}
          className="rounded-full bg-card pl-9"
        />
      </div>
      <Button type="submit" variant="secondary">
        Search
      </Button>
      {params.q && (
        <Button variant="ghost" asChild>
          <Link
            href={usersHref({ view: params.view, filter: params.filter })}
            scroll={false}
          >
            Clear
          </Link>
        </Button>
      )}
    </Form>
  );
}

export function MemberFilters({
  params,
  counts,
}: {
  params: UsersParams;
  counts: Record<MemberFilter, number>;
}) {
  return (
    <nav aria-label="Filter members">
      <ul data-drag-scroll className="no-scrollbar flex gap-2 overflow-x-auto">
        {MEMBER_FILTERS.map(({ value, label }) => {
          const current = params.filter === value;
          return (
            <li key={value} className="shrink-0">
              <Link
                href={usersHref({ filter: value, q: params.q })}
                aria-current={current ? "page" : undefined}
                scroll={false}
                className={cn(
                  "flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold whitespace-nowrap transition-colors",
                  current
                    ? "border-primary bg-primary-soft text-primary"
                    : "bg-card text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
              >
                {label}
                <span className="tabular-nums">{counts[value]}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/* ------------------------------------------------------------------------ */
/* Members                                                                   */
/* ------------------------------------------------------------------------ */

function activityText(m: Member) {
  const parts = [
    [m.comments, "comment"],
    [m.reactions, "reaction"],
    [m.messages, "message"],
    [m.calls, "voice call"],
  ] as const;
  const text = parts
    .filter(([n]) => n > 0)
    .map(([n, word]) => `${n} ${word}${n === 1 ? "" : "s"}`)
    .join(" · ");
  return text || "No activity yet";
}

export function MembersTable({
  members,
  filtered,
  end,
}: {
  members: Member[];
  filtered: boolean;
  /** Below the table: loads the next batch (`<ListEnd>`). */
  end?: ReactNode;
}) {
  if (members.length === 0) {
    return (
      <div className="rounded-lg bg-card">
        <EmptyState
          icon={UsersIcon}
          title={filtered ? "No members match" : "No members yet"}
          description={
            filtered
              ? "Try another name, email or filter."
              : "People who sign up will show here."
          }
        />
      </div>
    );
  }

  return (
    <div>
      <div className="overflow-hidden rounded-lg bg-card">
        <table className="w-full table-fixed text-sm">
          <caption className="sr-only">
            Members, their activity and remaining voice calls
          </caption>
          <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="px-3 py-2 font-medium sm:px-4">
                Member
              </th>
              <th
                scope="col"
                className="hidden w-32 px-3 py-2 font-medium 2xl:table-cell"
              >
                Joined
              </th>
              <th
                scope="col"
                className="hidden w-[34%] px-3 py-2 font-medium md:table-cell"
              >
                Activity
              </th>
              <th
                scope="col"
                className="w-16 px-2 py-2 text-center font-medium"
              >
                Calls
              </th>
              <th scope="col" className="w-16 px-3 py-2 sm:w-40 sm:px-4">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {members.map((m) => (
              <tr key={m.id}>
                <td className="px-3 py-3 sm:px-4">
                  <div className="flex items-center gap-3">
                    <PersonAvatar
                      name={m.name}
                      src={m.image}
                      className="hidden sm:flex"
                    />
                    <div className="min-w-0">
                      <p className="flex items-center gap-2">
                        <Link
                          href={memberHref(m.id)}
                          className="truncate font-semibold hover:text-primary hover:underline"
                        >
                          {m.name}
                        </Link>
                        {m.isOwner && (
                          <span className="shrink-0 rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-semibold text-primary">
                            You
                          </span>
                        )}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {m.email}
                      </p>
                      <p className="truncate text-xs text-muted-foreground 2xl:hidden">
                        Joined {dateFormat.format(m.joinedAt)}
                      </p>
                      <p className="text-xs text-muted-foreground md:hidden">
                        {activityText(m)}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="hidden px-3 py-3 whitespace-nowrap text-muted-foreground 2xl:table-cell">
                  {dateFormat.format(m.joinedAt)}
                </td>
                <td className="hidden px-3 py-3 text-muted-foreground md:table-cell">
                  {activityText(m)}
                </td>
                <td className="px-2 py-3 text-center">
                  <span
                    className={cn(
                      "inline-block min-w-7 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums",
                      m.callsLeft > 0
                        ? "bg-muted"
                        : "bg-warning/15 text-warning",
                    )}
                  >
                    {m.callsLeft}
                  </span>
                </td>
                <td className="px-3 py-3 text-right sm:px-4">
                  <GrantCalls userId={m.id} name={m.name} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {end}
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* Comments                                                                  */
/* ------------------------------------------------------------------------ */

export function CommentsList({
  comments,
  total,
  filtered,
  end,
}: {
  comments: AdminComment[];
  /** How many comments match in all (not just the batches shown). */
  total: number;
  filtered: boolean;
  /** Below the list: loads the next batch (`<ListEnd>`). */
  end?: ReactNode;
}) {
  if (comments.length === 0) {
    return (
      <div className="rounded-lg bg-card">
        <EmptyState
          icon={MessageCircleIcon}
          title={filtered ? "No comments match" : "No comments yet"}
          description={
            filtered
              ? "Try other words or another name."
              : "Comments on your projects will show here."
          }
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="px-1 text-sm text-muted-foreground">
        <span className="font-semibold text-foreground tabular-nums">
          {total.toLocaleString()}
        </span>{" "}
        {filtered ? "matching " : ""}
        {total === 1 ? "comment" : "comments"}, newest first
      </p>
      <div className="overflow-hidden rounded-lg bg-card">
        <ul className="divide-y">
          {comments.map((c) => (
            <li key={c.id}>
              <article className="flex items-start gap-3 p-3 sm:p-4">
                <PersonAvatar name={c.name} src={c.image} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm">
                    <Link
                      href={memberHref(c.userId)}
                      className="font-semibold wrap-break-word hover:text-primary hover:underline"
                    >
                      {c.name}
                    </Link>{" "}
                    {c.hidden && (
                      <span className="mr-1 inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 align-middle text-[11px] font-semibold text-muted-foreground">
                        <EyeOffIcon className="size-3" aria-hidden />
                        Hidden
                      </span>
                    )}
                    <span className="text-muted-foreground">on </span>
                    <Link
                      href={`/projects/${c.projectId}`}
                      className="font-semibold wrap-break-word hover:text-primary hover:underline"
                    >
                      {c.projectTitle}
                    </Link>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    <time dateTime={c.createdAt.toISOString()}>
                      {dateFormat.format(c.createdAt)}
                    </time>
                  </p>
                  <p className="mt-1 text-sm wrap-break-word whitespace-pre-line">
                    {c.content}
                  </p>
                </div>
                <CommentDeleteButton commentId={c.id} name={c.name} />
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

export function UsersSkeleton() {
  return (
    <>
      <div className="space-y-2">
        <Skeleton className="h-7 w-24" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="flex gap-4 border-b pb-2">
        <Skeleton className="h-7 w-24" />
        <Skeleton className="h-7 w-24" />
      </div>
      <Skeleton className="h-9 w-full rounded-full sm:max-w-sm" />
      <div className="rounded-lg bg-card p-3">
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="mb-3 h-14 w-full last:mb-0" />
        ))}
      </div>
    </>
  );
}
