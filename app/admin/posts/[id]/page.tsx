import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import {
  adminHref,
  parseAdminRange,
  rangeParam,
} from "@/features/admin/constants";
import { assertOwner } from "@/features/admin/guard";
import { getPostAnalytics } from "@/features/admin/posts-queries";
import { RangeTabs } from "@/features/admin/components/OverviewCards";
import {
  PostHeader,
  PostStatTiles,
  PostTrend,
  ReactionTypes,
  ShareChannels,
  TopEngagers,
} from "@/features/admin/components/PostDetail";

export const metadata: Metadata = {
  title: "Post analytics",
  robots: { index: false, follow: false },
};

export default async function AdminPostPage({
  params,
  searchParams,
}: PageProps<"/admin/posts/[id]">) {
  // Its own check: the layout's runs in parallel and can't protect this data
  await assertOwner();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const range = parseAdminRange((await searchParams).range);
  const data = await getPostAnalytics(id, range);
  if (!data) notFound();

  return (
    <>
      <PostHeader data={data} range={range} />
      <div className="self-start">
        <RangeTabs
          range={range}
          href={(r) =>
            adminHref(`/admin/posts/${id}`, { range: rangeParam(r) })
          }
        />
      </div>
      <PostStatTiles data={data} range={range} />
      <PostTrend data={data} range={range} />
      <div className="grid gap-4 *:min-w-0 xl:grid-cols-3">
        <ReactionTypes data={data} range={range} />
        <ShareChannels data={data} range={range} />
        <TopEngagers data={data} range={range} />
      </div>
    </>
  );
}
