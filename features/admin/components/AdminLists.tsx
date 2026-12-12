"use client";

import { ListEnd } from "@/components/shared/ListEnd";
import { useMorePages, type Page } from "@/hooks/use-more-pages";
import { fetchJson } from "@/lib/fetch-json";
import type { FeedbackStatus } from "@/features/feedback/constants";
import type {
  ActivityFilter,
  ChatbotOutcomeFilter,
  InboxParams,
  MemberTab,
  UsersParams,
} from "../constants";
import type { ActivityEvent } from "../activity-queries";
import type { ChatbotLogItem } from "../chatbot-queries";
import { adminKeys } from "../hooks";
import type { InboxItem } from "../inbox-queries";
import type {
  MemberComment,
  MemberReaction,
  MemberShare,
} from "../member-queries";
import type { ReviewFeedbackRow } from "../queries";
import type { HiddenComment } from "../posts-queries";
import type { AdminComment, Member } from "../users-queries";
import { ActivityRows, type ActivityDays } from "./Activity";
import { ChatbotLogsRows } from "./ChatbotAnalytics";
import { FeedbackReviewList } from "./FeedbackReview";
import { HiddenCommentsList as HiddenCommentsView } from "./HiddenComments";
import { InboxItems } from "./Inbox";
import {
  MemberCommentsRows,
  MemberReactionsRows,
  MemberSharesRows,
} from "./MemberProfile";
import { CommentsList, MembersTable } from "./Members";

/*
 * The admin lists: the page renders the first batch on the server, and these
 * wrappers load the rest from /api/admin/* as the owner scrolls. Pages give
 * each one a `key` per filter, so changing filters starts fresh.
 */

/** Fetches one batch and turns the named date fields back into Dates. */
async function fetchBatch<T>(
  path: string,
  query: Record<string, string>,
  dateFields: (keyof T)[],
): Promise<Page<T>> {
  const page = await fetchJson<Page<T>>(
    `/api/admin/${path}?${new URLSearchParams(query)}`,
  );
  return {
    ...page,
    items: page.items.map((item) => {
      const copy = { ...item };
      for (const field of dateFields) {
        const value = copy[field];
        if (typeof value === "string") {
          copy[field] = new Date(value) as T[keyof T];
        }
      }
      return copy;
    }),
  };
}

export function MembersList({
  params,
  firstPage,
}: {
  params: UsersParams;
  firstPage: Page<Member>;
}) {
  const { q, filter } = params;
  const { items, list, batches } = useMorePages({
    queryKey: adminKeys.members(q, filter),
    firstPage,
    itemKey: (member) => String(member.id),
    fetchPage: (cursor) =>
      fetchBatch<Member>("members", { q, filter, cursor }, ["joinedAt"]),
  });
  return (
    <MembersTable
      members={items}
      filtered={q !== "" || filter !== "all"}
      end={
        <ListEnd
          query={list}
          itemCount={items.length}
          noun="members"
          showEnd={batches > 1}
        />
      }
    />
  );
}

export function AdminCommentsList({
  q,
  firstPage,
  total,
}: {
  q: string;
  firstPage: Page<AdminComment>;
  total: number;
}) {
  const { items, list, batches } = useMorePages({
    queryKey: adminKeys.comments(q),
    firstPage,
    itemKey: (comment) => comment.id,
    fetchPage: (cursor) =>
      fetchBatch<AdminComment>("comments", { q, cursor }, ["createdAt"]),
  });
  return (
    <CommentsList
      comments={items}
      total={total}
      filtered={q !== ""}
      end={
        <ListEnd
          query={list}
          itemCount={items.length}
          noun="comments"
          showEnd={batches > 1}
        />
      }
    />
  );
}

export function HiddenCommentsList({
  firstPage,
  total,
}: {
  firstPage: Page<HiddenComment>;
  total: number;
}) {
  const { items, list, batches } = useMorePages({
    queryKey: adminKeys.hiddenComments,
    firstPage,
    itemKey: (comment) => comment.id,
    fetchPage: (cursor) =>
      fetchBatch<HiddenComment>("hidden-comments", { cursor }, [
        "hiddenAt",
        "createdAt",
      ]),
  });
  return (
    <HiddenCommentsView
      comments={items}
      total={total}
      end={
        <ListEnd
          query={list}
          itemCount={items.length}
          noun="comments"
          showEnd={batches > 1}
        />
      }
    />
  );
}

export function InboxList({
  params,
  firstPage,
}: {
  params: InboxParams;
  firstPage: Page<InboxItem>;
}) {
  const { status, type } = params;
  const { items, list, batches } = useMorePages({
    queryKey: adminKeys.inbox(status, type),
    firstPage,
    itemKey: (item) => `${item.source}-${item.id}`,
    fetchPage: (cursor) =>
      fetchBatch<InboxItem>("inbox", { status, type, cursor }, ["createdAt"]),
  });
  return (
    <InboxItems
      params={params}
      items={items}
      end={
        <ListEnd
          query={list}
          itemCount={items.length}
          noun="items"
          showEnd={batches > 1}
        />
      }
    />
  );
}

export function ActivityList({
  filter,
  firstPage,
  days,
}: {
  filter: ActivityFilter;
  firstPage: Page<ActivityEvent>;
  days: ActivityDays;
}) {
  const { items, list, batches } = useMorePages({
    queryKey: adminKeys.activity(filter),
    firstPage,
    itemKey: (event) => `${event.kind}-${event.id}`,
    fetchPage: (cursor) =>
      fetchBatch<ActivityEvent>("activity", { kind: filter, cursor }, ["at"]),
  });
  return (
    <ActivityRows
      filter={filter}
      events={items}
      days={days}
      end={
        <ListEnd
          query={list}
          itemCount={items.length}
          noun="events"
          showEnd={batches > 1}
        />
      }
    />
  );
}

export function FeedbackList({
  status,
  firstPage,
}: {
  status: FeedbackStatus;
  firstPage: Page<ReviewFeedbackRow>;
}) {
  const { items, list, batches } = useMorePages({
    queryKey: adminKeys.feedback(status),
    firstPage,
    itemKey: (row) => row.id,
    fetchPage: (cursor) =>
      fetchBatch<ReviewFeedbackRow>("feedback", { status, cursor }, [
        "createdAt",
        "updatedAt",
        "reviewedAt",
      ]),
  });
  return (
    <FeedbackReviewList
      status={status}
      rows={items}
      end={
        <ListEnd
          query={list}
          itemCount={items.length}
          noun="entries"
          showEnd={batches > 1}
        />
      }
    />
  );
}

function useMemberActivityMore<T extends { id: string; createdAt: Date }>(
  userId: number,
  tab: MemberTab,
  firstPage: Page<T>,
) {
  return useMorePages({
    queryKey: adminKeys.memberActivity(userId, tab),
    firstPage,
    itemKey: (item) => item.id,
    fetchPage: (cursor) =>
      fetchBatch<T>(
        "member-activity",
        { userId: String(userId), tab, cursor },
        ["createdAt"],
      ),
  });
}

export function MemberCommentsList({
  userId,
  memberName,
  firstPage,
}: {
  userId: number;
  memberName: string;
  firstPage: Page<MemberComment>;
}) {
  const { items, list, batches } = useMemberActivityMore(
    userId,
    "comments",
    firstPage,
  );
  return (
    <MemberCommentsRows
      comments={items}
      memberName={memberName}
      end={
        <ListEnd
          query={list}
          itemCount={items.length}
          noun="comments"
          showEnd={batches > 1}
        />
      }
    />
  );
}

export function MemberReactionsList({
  userId,
  firstPage,
}: {
  userId: number;
  firstPage: Page<MemberReaction>;
}) {
  const { items, list, batches } = useMemberActivityMore(
    userId,
    "reactions",
    firstPage,
  );
  return (
    <MemberReactionsRows
      reactions={items}
      end={
        <ListEnd
          query={list}
          itemCount={items.length}
          noun="reactions"
          showEnd={batches > 1}
        />
      }
    />
  );
}

export function MemberSharesList({
  userId,
  firstPage,
}: {
  userId: number;
  firstPage: Page<MemberShare>;
}) {
  const { items, list, batches } = useMemberActivityMore(
    userId,
    "shares",
    firstPage,
  );
  return (
    <MemberSharesRows
      shares={items}
      end={
        <ListEnd
          query={list}
          itemCount={items.length}
          noun="shares"
          showEnd={batches > 1}
        />
      }
    />
  );
}

export function ChatbotLogsList({
  outcome,
  firstPage,
}: {
  outcome: ChatbotOutcomeFilter;
  firstPage: Page<ChatbotLogItem>;
}) {
  const { items, list, batches } = useMorePages({
    queryKey: adminKeys.chatbot(outcome),
    firstPage,
    itemKey: (item) => item.id,
    fetchPage: (cursor) =>
      fetchBatch<ChatbotLogItem>("chatbot", { outcome, cursor }, ["createdAt"]),
  });
  return (
    <ChatbotLogsRows
      items={items}
      outcome={outcome}
      end={
        <ListEnd
          query={list}
          itemCount={items.length}
          noun="questions"
          showEnd={batches > 1}
        />
      }
    />
  );
}
