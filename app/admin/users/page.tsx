import type { Metadata } from "next";
import { parseUsersParams, type UsersParams } from "@/features/admin/constants";
import { assertOwner } from "@/features/admin/guard";
import { getMembers, getRecentComments } from "@/features/admin/users-queries";
import {
  AdminCommentsList,
  MembersList,
} from "@/features/admin/components/AdminLists";
import {
  MemberFilters,
  UsersSearch,
  UsersTabs,
} from "@/features/admin/components/Members";

export const metadata: Metadata = {
  title: "Users",
  robots: { index: false, follow: false },
};

export default async function AdminUsersPage({
  searchParams,
}: PageProps<"/admin/users">) {
  // Its own check: the layout's runs in parallel and can't protect this data
  await assertOwner();
  const params = parseUsersParams(await searchParams);

  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold">Users</h1>
        <p className="text-sm text-muted-foreground">
          Grant voice-assistant calls and remove unwanted comments.
        </p>
      </div>
      <UsersTabs active={params.view} />
      <UsersSearch params={params} />
      {params.view === "members" ? (
        <Members params={params} />
      ) : (
        <Comments q={params.q} />
      )}
    </>
  );
}

async function Members({ params }: { params: UsersParams }) {
  const { items, nextCursor, counts } = await getMembers(params);
  return (
    <>
      <MemberFilters params={params} counts={counts ?? { all: 0, out: 0 }} />
      <MembersList
        key={`${params.q}|${params.filter}`}
        params={params}
        firstPage={{ items, nextCursor }}
      />
    </>
  );
}

async function Comments({ q }: { q: string }) {
  const { items, nextCursor, total } = await getRecentComments({ q });
  return (
    <AdminCommentsList
      key={q}
      q={q}
      firstPage={{ items, nextCursor }}
      total={total ?? items.length}
    />
  );
}
