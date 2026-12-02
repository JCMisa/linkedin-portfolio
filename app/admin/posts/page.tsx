import type { Metadata } from "next";
import {
  parseAdminRange,
  parsePostSort,
  postsHref,
} from "@/features/admin/constants";
import { assertOwner } from "@/features/admin/guard";
import { getPostsAnalytics } from "@/features/admin/posts-queries";
import { RangeTabs } from "@/features/admin/components/OverviewCards";
import { PostsTable } from "@/features/admin/components/PostsTable";

export const metadata: Metadata = {
  title: "Posts",
  robots: { index: false, follow: false },
};

export default async function AdminPostsPage({
  searchParams,
}: PageProps<"/admin/posts">) {
  // Its own check: the layout's runs in parallel and can't protect this data
  await assertOwner();
  const params = await searchParams;
  const range = parseAdminRange(params.range);
  const sort = parsePostSort(params.sort);
  const { posts, generatedAt } = await getPostsAnalytics(range, sort);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Posts</h1>
          <p className="text-sm text-muted-foreground">
            How each project is doing, last {range} days (Philippine time),
            compared with the {range} days before.
          </p>
        </div>
        <RangeTabs range={range} href={(r) => postsHref(r, sort)} />
      </div>

      <PostsTable
        posts={posts}
        range={range}
        sort={sort}
        generatedAt={generatedAt}
      />
    </>
  );
}
