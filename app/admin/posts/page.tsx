import type { Metadata } from "next";
import {
  parseAdminRange,
  parsePostSort,
  parsePostsView,
  postsHref,
} from "@/features/admin/constants";
import { assertOwner } from "@/features/admin/guard";
import {
  getHiddenCommentCount,
  getHiddenComments,
  getPostsAnalytics,
} from "@/features/admin/posts-queries";
import { HiddenCommentsList } from "@/features/admin/components/AdminLists";
import { AddProjectButton } from "@/features/admin/components/EditPostButton";
import { RangeTabs } from "@/features/admin/components/OverviewCards";
import {
  PostsTable,
  PostsViewTabs,
} from "@/features/admin/components/PostsTable";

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
  const view = parsePostsView(params.view);

  if (view === "hidden") {
    const { items, nextCursor, total } = await getHiddenComments({});
    return (
      <>
        <div>
          <h1 className="text-2xl font-semibold">Posts</h1>
          <p className="text-sm text-muted-foreground">
            Comments you&apos;ve hidden from your projects. Unhide one to show
            it again, or delete it for good.
          </p>
        </div>
        <PostsViewTabs active="hidden" hiddenCount={total ?? items.length} />
        <HiddenCommentsList
          firstPage={{ items, nextCursor }}
          total={total ?? items.length}
        />
      </>
    );
  }

  const range = parseAdminRange(params.range);
  const sort = parsePostSort(params.sort);
  const [{ posts, generatedAt }, hiddenCount] = await Promise.all([
    getPostsAnalytics(range, sort),
    getHiddenCommentCount(),
  ]);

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
        <div className="flex flex-wrap items-center gap-2">
          <RangeTabs range={range} href={(r) => postsHref(r, sort)} />
          <AddProjectButton />
        </div>
      </div>

      <PostsViewTabs active="posts" hiddenCount={hiddenCount} />

      <PostsTable
        posts={posts}
        range={range}
        sort={sort}
        generatedAt={generatedAt}
      />
    </>
  );
}
