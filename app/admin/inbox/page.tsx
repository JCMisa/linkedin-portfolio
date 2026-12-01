import type { Metadata } from "next";
import { parseInboxParams } from "@/features/admin/constants";
import { assertOwner } from "@/features/admin/guard";
import { getInbox, getInboxDetail } from "@/features/admin/inbox-queries";
import { InboxList } from "@/features/admin/components/AdminLists";
import {
  InboxDetailPanel,
  InboxFilters,
} from "@/features/admin/components/Inbox";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Inbox",
  robots: { index: false, follow: false },
};

export default async function AdminInboxPage({
  searchParams,
}: PageProps<"/admin/inbox">) {
  // Its own check: the layout's runs in parallel and can't protect this data
  await assertOwner();
  const params = parseInboxParams(await searchParams);
  const [list, detail] = await Promise.all([
    getInbox(params),
    params.item ? getInboxDetail(params.item) : null,
  ]);
  const open = params.item !== null;

  return (
    <>
      {/* Below xl an open item takes the whole screen */}
      <div className={cn(open && "max-xl:sr-only")}>
        <h1 className="text-2xl font-semibold">Inbox</h1>
        <p className="text-sm text-muted-foreground">
          Contact-form messages and voice-assistant calls, newest first.
        </p>
      </div>
      <div className={cn(open && "max-xl:hidden")}>
        <InboxFilters
          params={params}
          counts={
            list.counts ?? { all: 0, new: 0, in_progress: 0, resolved: 0 }
          }
        />
      </div>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-[20rem_minmax(0,1fr)]">
        <div className={cn("min-w-0", open && "max-xl:hidden")}>
          <InboxList
            key={`${params.status}|${params.type}`}
            params={params}
            firstPage={{ items: list.items, nextCursor: list.nextCursor }}
          />
        </div>
        <div
          className={cn(
            "no-scrollbar min-w-0 xl:sticky xl:top-19.25 xl:max-h-[calc(100dvh-53px-3rem)] xl:self-start xl:overflow-y-auto",
            !open && "max-xl:hidden",
          )}
        >
          <InboxDetailPanel params={params} detail={detail} />
        </div>
      </div>
    </>
  );
}
