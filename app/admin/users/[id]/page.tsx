import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  MemberCommentsList,
  MemberReactionsList,
  MemberSharesList,
} from "@/features/admin/components/AdminLists";
import {
  MemberHeader,
  MemberTabs,
} from "@/features/admin/components/MemberProfile";
import { parseMemberTab } from "@/features/admin/constants";
import { assertOwner } from "@/features/admin/guard";
import {
  getMemberComments,
  getMemberProfile,
  getMemberReactions,
  getMemberShares,
} from "@/features/admin/member-queries";

export const metadata: Metadata = {
  title: "Member profile",
  robots: { index: false, follow: false },
};

const MAX_INT_32 = 2_147_483_647;

export default async function AdminMemberPage({
  params,
  searchParams,
}: PageProps<"/admin/users/[id]">) {
  // Its own check: the layout's runs in parallel and can't protect this data
  await assertOwner();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!/^[1-9]\d{0,9}$/.test(id)) notFound();
  const userId = Number(id);
  if (userId > MAX_INT_32) notFound();

  const tab = parseMemberTab(query.tab);
  const [profile, commentsPage, reactionsPage, sharesPage] = await Promise.all([
    getMemberProfile(userId),
    tab === "comments" ? getMemberComments({ userId }) : null,
    tab === "reactions" ? getMemberReactions({ userId }) : null,
    tab === "shares" ? getMemberShares({ userId }) : null,
  ]);
  if (!profile) notFound();

  return (
    <>
      <MemberHeader profile={profile} />
      <MemberTabs
        userId={profile.id}
        active={tab}
        counts={{
          comments: profile.comments,
          reactions: profile.reactions,
          shares: profile.shares,
        }}
      />
      {tab === "comments" && commentsPage && (
        <MemberCommentsList
          key={`${profile.id}:comments`}
          userId={profile.id}
          memberName={profile.name}
          firstPage={commentsPage}
        />
      )}
      {tab === "reactions" && reactionsPage && (
        <MemberReactionsList
          key={`${profile.id}:reactions`}
          userId={profile.id}
          firstPage={reactionsPage}
        />
      )}
      {tab === "shares" && sharesPage && (
        <MemberSharesList
          key={`${profile.id}:shares`}
          userId={profile.id}
          firstPage={sharesPage}
        />
      )}
    </>
  );
}
