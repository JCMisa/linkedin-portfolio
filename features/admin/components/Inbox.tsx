import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowLeftIcon,
  BotIcon,
  CheckCircle2Icon,
  CircleDotIcon,
  InboxIcon,
  LoaderIcon,
  MailIcon,
  MailOpenIcon,
  PhoneIcon,
  type LucideIcon,
} from "lucide-react";
import { CopyButton } from "@/components/shared/CopyButton";
import { EmptyState } from "@/components/shared/EmptyState";
import { PersonAvatar } from "@/components/shared/PersonAvatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { topicLabel, type ConcernStatus } from "@/features/concerns/constants";
import { cn } from "@/lib/utils";
import {
  ADMIN_TIME_ZONE,
  INBOX_STATUS_TABS,
  INBOX_TYPES,
  inboxHref,
  type InboxParams,
} from "../constants";
import type { InboxDetail, InboxItem, InboxList } from "../inbox-queries";
import { InboxDeleteButton } from "./InboxDeleteButton";
import { InboxStatusControl } from "./InboxStatusControl";

const shortDate = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: ADMIN_TIME_ZONE,
});
const fullDate = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: ADMIN_TIME_ZONE,
});

const STATUS: Record<
  ConcernStatus,
  { label: string; icon: LucideIcon; className: string }
> = {
  new: { label: "New", icon: CircleDotIcon, className: "text-warning" },
  in_progress: {
    label: "In progress",
    icon: LoaderIcon,
    className: "text-primary",
  },
  resolved: {
    label: "Resolved",
    icon: CheckCircle2Icon,
    className: "text-success",
  },
};

/** Icon plus text, so status never relies on color alone. */
function StatusLabel({ status }: { status: ConcernStatus }) {
  const { label, icon: Icon, className } = STATUS[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap",
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {label}
    </span>
  );
}

/* ------------------------------------------------------------------------ */
/* Filters                                                                   */
/* ------------------------------------------------------------------------ */

/** Status tabs with counts, then where the item came from or its topic. */
export function InboxFilters({
  params,
  counts,
}: {
  params: InboxParams;
  counts: NonNullable<InboxList["counts"]>;
}) {
  return (
    <div className="flex flex-col gap-3">
      <nav aria-label="Status" className="border-b">
        <ul
          data-drag-scroll
          className="no-scrollbar -mb-px flex gap-1 overflow-x-auto"
        >
          {INBOX_STATUS_TABS.map(({ value, label }) => {
            const current = params.status === value;
            return (
              <li key={value}>
                <Link
                  href={inboxHref({ status: value, type: params.type })}
                  aria-current={current ? "page" : undefined}
                  scroll={false}
                  className={cn(
                    "flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors",
                    current
                      ? "border-primary text-primary"
                      : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  {label}
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-xs tabular-nums",
                      current
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    {counts[value]}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <nav aria-label="Type">
        <ul
          data-drag-scroll
          className="no-scrollbar flex gap-2 overflow-x-auto"
        >
          {INBOX_TYPES.map(({ value, label }) => {
            const current = params.type === value;
            return (
              <li key={value} className="shrink-0">
                <Link
                  href={inboxHref({ status: params.status, type: value })}
                  aria-current={current ? "page" : undefined}
                  scroll={false}
                  className={cn(
                    "block rounded-full border px-3 py-1 text-sm font-semibold whitespace-nowrap transition-colors",
                    current
                      ? "border-primary bg-primary-soft text-primary"
                      : "bg-card text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                >
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* List                                                                      */
/* ------------------------------------------------------------------------ */

export function InboxItems({
  params,
  items,
  end,
}: {
  params: InboxParams;
  items: InboxItem[];
  /** Below the list: loads the next batch (`<ListEnd>`). */
  end?: ReactNode;
}) {
  if (items.length === 0) {
    const filtered = params.status !== "all" || params.type !== "all";
    return (
      <div className="rounded-lg bg-card">
        <EmptyState
          icon={InboxIcon}
          title={filtered ? "Nothing matches" : "Your inbox is empty"}
          description={
            filtered
              ? "No messages or calls fit these filters."
              : "Contact-form messages and voice calls will show up here."
          }
          action={
            filtered ? (
              <Button variant="secondary" size="sm" asChild>
                <Link href="/admin/inbox">Clear filters</Link>
              </Button>
            ) : undefined
          }
        />
      </div>
    );
  }

  return (
    <div>
      <div className="overflow-hidden rounded-lg bg-card">
        <ul className="divide-y">
          {items.map((item) => {
            const selected =
              params.item?.source === item.source && params.item.id === item.id;
            const isNew = item.status === "new";
            return (
              <li key={`${item.source}-${item.id}`}>
                <Link
                  href={inboxHref({
                    status: params.status,
                    type: params.type,
                    item: { source: item.source, id: item.id },
                  })}
                  aria-current={selected ? "true" : undefined}
                  className={cn(
                    "flex gap-3 border-l-2 p-3 transition-colors",
                    selected
                      ? "border-l-primary bg-primary-soft"
                      : "border-l-transparent hover:bg-accent",
                  )}
                >
                  <PersonAvatar name={item.name} src={item.image} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p
                        className={cn(
                          "truncate text-sm",
                          isNew ? "font-semibold" : "font-medium",
                        )}
                      >
                        {item.name}
                      </p>
                      <time
                        dateTime={item.createdAt.toISOString()}
                        className="shrink-0 text-xs text-muted-foreground"
                      >
                        {shortDate.format(item.createdAt)}
                      </time>
                    </div>
                    <p
                      className={cn(
                        "truncate text-sm",
                        isNew && "font-semibold",
                      )}
                    >
                      {item.title}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {item.preview}
                    </p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <StatusLabel status={item.status} />
                      <span className="inline-flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
                        {item.source === "voice" ? (
                          <BotIcon className="size-3.5 shrink-0" aria-hidden />
                        ) : (
                          <MailIcon className="size-3.5 shrink-0" aria-hidden />
                        )}
                        <span className="truncate">
                          {item.topic ? topicLabel(item.topic) : "Voice call"}
                        </span>
                      </span>
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
      {end}
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* Detail                                                                    */
/* ------------------------------------------------------------------------ */

const EMAIL_SOURCE = {
  form: "Entered on the contact form",
  call: "Said during the call",
  account: "Their sign-in account",
} as const;

function ContactRow({
  icon: Icon,
  value,
  note,
  copyLabel,
}: {
  icon: LucideIcon;
  value: string;
  note: string;
  copyLabel: string;
}) {
  return (
    <li className="flex items-center gap-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary">
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{value}</p>
        <p className="truncate text-xs text-muted-foreground">{note}</p>
      </div>
      <CopyButton value={value} label={copyLabel} />
    </li>
  );
}

function mailtoHref(detail: InboxDetail, address: string) {
  const first = detail.name === "Guest" ? "there" : detail.name.split(/\s+/)[0];
  const subject =
    detail.source === "voice"
      ? `Following up on your call: ${detail.title}`
      : `Re: ${detail.title}`;
  return `mailto:${address}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`Hi ${first},\n\n`)}`;
}

/** Back to the list on screens too narrow for two panes. */
function BackLink({ params }: { params: InboxParams }) {
  return (
    <Button variant="ghost" size="sm" className="self-start xl:hidden" asChild>
      <Link href={inboxHref({ status: params.status, type: params.type })}>
        <ArrowLeftIcon />
        Back to inbox
      </Link>
    </Button>
  );
}

function DetailCard({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3 border-t p-4 sm:p-5">
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

export function InboxDetailPanel({
  params,
  detail,
}: {
  params: InboxParams;
  detail: InboxDetail | null;
}) {
  if (!detail) {
    return (
      <div className="flex flex-col gap-3">
        {params.item && <BackLink params={params} />}
        <div className="rounded-lg bg-card py-10">
          <EmptyState
            icon={MailOpenIcon}
            title={
              params.item ? "This item no longer exists" : "Select a message"
            }
            description={
              params.item
                ? "It may have been deleted by the person who sent it."
                : "Pick one from the list to read it and reply."
            }
          />
        </div>
      </div>
    );
  }

  const voice = detail.source === "voice";

  return (
    <div className="flex flex-col gap-3">
      <BackLink params={params} />
      <article
        aria-labelledby="inbox-detail-title"
        className="overflow-hidden rounded-lg bg-card"
      >
        <header className="space-y-4 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <PersonAvatar
              name={detail.name}
              src={detail.image}
              className="size-12"
            />
            <div className="min-w-0 flex-1">
              <h2
                id="inbox-detail-title"
                className="text-base font-semibold wrap-break-word"
              >
                {detail.title}
              </h2>
              <p className="text-sm wrap-break-word">{detail.name}</p>
              <p className="text-xs text-muted-foreground">
                {detail.topicLabel} ·{" "}
                <time dateTime={detail.createdAt.toISOString()}>
                  {fullDate.format(detail.createdAt)}
                </time>
              </p>
            </div>
          </div>
          <div className="space-y-2">
            <InboxStatusControl
              key={`${detail.source}-${detail.id}`}
              source={detail.source}
              id={detail.id}
              status={detail.status}
            />
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                {voice
                  ? "Only you see this status."
                  : "The sender sees this status on the contact page."}
              </p>
              <InboxDeleteButton
                key={`delete-${detail.source}-${detail.id}`}
                source={detail.source}
                id={detail.id}
                name={detail.name}
                backHref={inboxHref({
                  status: params.status,
                  type: params.type,
                })}
              />
            </div>
          </div>
        </header>

        <DetailCard title={voice ? "Call summary" : "Message"}>
          <p className="text-sm leading-relaxed wrap-break-word whitespace-pre-line">
            {detail.body || "No summary was recorded."}
          </p>
        </DetailCard>

        <DetailCard title="Reply">
          {detail.email || detail.phone ? (
            <>
              <ul className="space-y-2">
                {detail.email && (
                  <ContactRow
                    icon={MailIcon}
                    value={detail.email.address}
                    note={EMAIL_SOURCE[detail.email.from]}
                    copyLabel="Email"
                  />
                )}
                {detail.phone && (
                  <ContactRow
                    icon={PhoneIcon}
                    value={detail.phone}
                    note="Said during the call"
                    copyLabel="Phone number"
                  />
                )}
              </ul>
              <div className="flex flex-wrap gap-2">
                {detail.email && (
                  <Button size="sm" asChild>
                    <a href={mailtoHref(detail, detail.email.address)}>
                      <MailIcon />
                      Reply by email
                    </a>
                  </Button>
                )}
                {detail.phone && (
                  <Button size="sm" variant="secondary" asChild>
                    <a href={`tel:${detail.phone.replace(/[^\d+]/g, "")}`}>
                      <PhoneIcon />
                      Call
                    </a>
                  </Button>
                )}
              </div>
              {voice && (
                <p className="text-xs text-muted-foreground">
                  Details from a call are transcribed by AI. Check them before
                  you send anything.
                </p>
              )}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              No contact details were captured.
            </p>
          )}
          {detail.account && detail.account.email !== detail.email?.address && (
            <p className="text-xs wrap-break-word text-muted-foreground">
              Sent from the account of {detail.account.name} (
              {detail.account.email}).
            </p>
          )}
        </DetailCard>

        {detail.transcript.length > 0 && (
          <details className="border-t">
            <summary className="cursor-pointer p-4 text-sm font-semibold select-none hover:bg-accent sm:px-5">
              Transcript ({detail.transcript.length} turns)
            </summary>
            <ol className="flex flex-col gap-2 p-4 pt-1 sm:px-5">
              {detail.transcript.map((turn, i) => (
                <li
                  key={i}
                  className={cn(
                    "max-w-[85%] rounded-lg px-3 py-2 text-sm wrap-break-word",
                    turn.role === "user"
                      ? "self-end rounded-tr-sm bg-primary-soft"
                      : "self-start rounded-tl-sm bg-muted",
                  )}
                >
                  <span className="block text-xs font-semibold text-muted-foreground">
                    {turn.role === "user" ? "Caller" : "JCM Assistant"}
                  </span>
                  {turn.content}
                </li>
              ))}
            </ol>
          </details>
        )}
      </article>
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* Loading                                                                   */
/* ------------------------------------------------------------------------ */

export function InboxSkeleton() {
  return (
    <>
      <div className="space-y-2">
        <Skeleton className="h-7 w-24" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="flex gap-4 border-b pb-2">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-7 w-20" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-[20rem_minmax(0,1fr)]">
        <div className="space-y-px overflow-hidden rounded-lg bg-card p-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="mb-3 h-20 w-full" />
          ))}
        </div>
        <Skeleton className="hidden h-96 w-full rounded-lg xl:block" />
      </div>
    </>
  );
}
