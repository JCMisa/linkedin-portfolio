import type { Metadata } from "next";
import { getActivityPage } from "@/features/admin/activity-queries";
import { activityKinds, parseActivityFilter } from "@/features/admin/constants";
import { assertOwner } from "@/features/admin/guard";
import { lastLocalDays } from "@/features/admin/sql";
import { ActivityFilters } from "@/features/admin/components/Activity";
import { ActivityList } from "@/features/admin/components/AdminLists";

export const metadata: Metadata = {
  title: "Activity",
  robots: { index: false, follow: false },
};

export default async function AdminActivityPage({
  searchParams,
}: PageProps<"/admin/activity">) {
  // Its own check: the layout's runs in parallel and can't protect this data
  await assertOwner();
  const filter = parseActivityFilter((await searchParams).kind);
  const firstPage = await getActivityPage({ kinds: activityKinds(filter) });
  // Request time (the owner check made this page dynamic)
  const [yesterday, today] = lastLocalDays(2);

  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold">Activity</h1>
        <p className="text-sm text-muted-foreground">
          Everything visitors did, newest first. Your own activity is left out.
        </p>
      </div>
      <ActivityFilters active={filter} />
      <ActivityList
        key={filter}
        filter={filter}
        firstPage={firstPage}
        days={{ today, yesterday }}
      />
    </>
  );
}
