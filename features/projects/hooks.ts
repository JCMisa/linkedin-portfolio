"use client";

import { useUser } from "@clerk/nextjs";
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query";
import { useRef } from "react";
import { toast } from "sonner";
import type { ProjectsType } from "@/db/schema";
import { getActionError } from "@/lib/action-result";
import { fetchJson } from "@/lib/fetch-json";
import { createComment, deleteComment } from "./actions/comments";
import { setProjectReaction } from "./actions/reactions";
import { recordShare } from "./actions/shares";
import type { ReactionType, ShareChannel } from "./constants";
import {
  applyReaction,
  type ReactionCount,
  type ReactionSummary,
} from "./lib/reactions";
import type { ProjectCategory } from "./schemas";
import type { OptimizedProject } from "./types";

type Filters = { q?: string; category?: ProjectCategory | null };
type FeedPage = { items: OptimizedProject[]; nextCursor: string | null };
type GridPage = {
  items: ProjectsType[];
  nextCursor: string | null;
  /** Matches in total; only on the first page. */
  total: number | null;
};

export type ProjectComment = {
  id: string;
  content: string;
  createdAt: Date;
  user: { id: number; name: string; image: string | null; role: string } | null;
};

export const projectKeys = {
  all: ["projects"] as const,
  feed: (f: Filters) =>
    ["projects", "feed", f.q ?? "", f.category ?? null] as const,
  search: (f: Filters) =>
    ["projects", "search", f.q ?? "", f.category ?? null] as const,
  comments: (projectId: string) => ["projects", projectId, "comments"] as const,
  likes: (projectId: string) => ["projects", projectId, "likes"] as const,
};

export type CommentsPage = {
  items: ProjectComment[];
  nextCursor: string | null;
  /** All comments on the project; only on the first batch. */
  total?: number;
};

export type Liker = {
  likeId: string;
  type: ReactionType;
  userId: number | null;
  userName: string | null;
  userImage: string | null;
  userRole: string | null;
};
type LikersPage = {
  items: Liker[];
  nextCursor: string | null;
  /** Counts per reaction type; only on the first batch. */
  counts?: ReactionCount[];
};

/** JSON turns Dates into strings; restore the timestamp fields. */
function withDates<T extends { createdAt: unknown; updatedAt?: unknown }>(
  row: T,
): T {
  return {
    ...row,
    createdAt: new Date(row.createdAt as string),
    ...(row.updatedAt !== undefined && {
      updatedAt: new Date(row.updatedAt as string),
    }),
  };
}

function toSearchParams(f: Filters & { cursor?: string; limit?: number }) {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.category) p.set("category", f.category);
  if (f.cursor) p.set("cursor", f.cursor);
  if (f.limit) p.set("limit", String(f.limit));
  return p.toString();
}

/**
 * Infinite home feed. The first page is rendered on the server and passed as
 * `initialPage` (used only for the unfiltered view); later batches load as
 * the user scrolls (`<ListEnd>`).
 */
export function useProjectsFeed(
  filters: Filters,
  initialPage?: FeedPage,
  limit = 5,
) {
  const unfiltered = !filters.q && !filters.category;
  return useInfiniteQuery({
    queryKey: projectKeys.feed(filters),
    queryFn: async ({ pageParam }) => {
      const page = await fetchJson<FeedPage>(
        `/api/projects?${toSearchParams({ ...filters, cursor: pageParam, limit })}`,
      );
      return { ...page, items: page.items.map(withDates) };
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    initialData:
      unfiltered && initialPage
        ? { pages: [initialPage], pageParams: [undefined] }
        : undefined,
    placeholderData: keepPreviousData,
    // Loaded batches survive leaving the page: Next keeps the last few pages
    // alive (Activity), and this cache covers the rest, so coming back shows
    // them at once. Likes and comments refresh the feed themselves.
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
  });
}

/**
 * The /projects grid: batches of `limit` projects matching the filters,
 * loaded as the user scrolls. The first page carries the total match count.
 */
export function useProjectGrid(filters: Filters, limit = 8) {
  return useInfiniteQuery({
    queryKey: projectKeys.search(filters),
    queryFn: async ({ pageParam }) => {
      const page = await fetchJson<GridPage>(
        `/api/projects/search?${toSearchParams({ ...filters, cursor: pageParam, limit })}`,
      );
      return { ...page, items: page.items.map(withDates) };
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
  });
}

/**
 * A project's comments, 10 per batch, newest first; `loadMore` adds the next
 * batch ("Load more comments"). `initialPage` (rendered on the server) shows
 * until the client query loads; it is NOT passed as initialData, because a
 * query that holds data reads Date.now() during render (staleness), which
 * Cache Components rejects in prerendered pages. The first batch fetches on
 * mount; comment mutations refetch every loaded batch.
 */
export function useProjectComments(
  projectId: string,
  initialPage?: CommentsPage,
) {
  const query = useInfiniteQuery({
    queryKey: projectKeys.comments(projectId),
    queryFn: async ({ pageParam }) => {
      const qs = pageParam ? `?cursor=${encodeURIComponent(pageParam)}` : "";
      const page = await fetchJson<CommentsPage>(
        `/api/projects/${projectId}/comments${qs}`,
      );
      return { ...page, items: page.items.map(withDates) };
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const loaded = !!query.data;
  const pages = query.data?.pages ?? (initialPage ? [initialPage] : []);
  return {
    comments: pages.flatMap((page) => page.items),
    isLoading: query.isLoading && !initialPage,
    hasMore: loaded ? query.hasNextPage : !!initialPage?.nextCursor,
    /** False until the first batch has loaded in the browser. */
    canLoadMore: loaded && !query.isFetchingNextPage,
    isLoadingMore: query.isFetchingNextPage,
    loadMoreFailed: query.isFetchNextPageError,
    loadMore: () => query.fetchNextPage(),
  };
}

/**
 * Who reacted to a project, 20 per batch (the reactions dialog). `type`
 * limits it to one reaction; each tab is its own list.
 */
export function useProjectLikers(
  projectId: string,
  type: ReactionType | null,
  enabled: boolean,
) {
  return useInfiniteQuery({
    queryKey: [...projectKeys.likes(projectId), type ?? "all"],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams();
      if (type) params.set("type", type);
      if (pageParam) params.set("cursor", pageParam);
      return fetchJson<LikersPage>(
        `/api/projects/${projectId}/likes?${params}`,
      );
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled,
  });
}

/** Changes one project in every cached feed list (all filters). */
function patchFeedProject(
  qc: QueryClient,
  projectId: string,
  patch: (item: OptimizedProject) => Partial<OptimizedProject>,
) {
  qc.setQueriesData<InfiniteData<FeedPage>>(
    { queryKey: ["projects", "feed"] },
    (data) =>
      data && {
        ...data,
        pages: data.pages.map((page) => ({
          ...page,
          items: page.items.map((item) =>
            item.id === projectId ? { ...item, ...patch(item) } : item,
          ),
        })),
      },
  );
}

/**
 * Counts a share in the background. A failure is only logged: it must never
 * get in the way of the share itself.
 */
export function useRecordShare(projectId: string) {
  const qc = useQueryClient();
  return (channel: ShareChannel) => {
    recordShare({ projectId, channel })
      .then((result) => {
        if (!result?.data?.recorded) return;
        patchFeedProject(qc, projectId, (item) => ({
          sharesCount: item.sharesCount + 1,
        }));
      })
      .catch((error) => console.error("Error recording share:", error));
  };
}

/**
 * The viewer's reaction on a feed post. The feed cache is the source of truth,
 * so the change shows at once in every filtered view and survives leaving the
 * page; it rolls back if the server refuses it.
 */
export function useProjectReaction(project: OptimizedProject) {
  const { user } = useUser();
  const qc = useQueryClient();
  const pending = useRef(0);
  const confirmed = useRef<ReactionSummary>(null);

  const summary: ReactionSummary = {
    myReaction: project.myReaction,
    total: project.reactionsCount,
    top: project.topReactions,
  };

  const write = (next: ReactionSummary) =>
    patchFeedProject(qc, project.id, () => ({
      myReaction: next.myReaction,
      reactionsCount: next.total,
      topReactions: next.top,
    }));

  const react = async (type: ReactionType | null) => {
    if (!user) {
      toast.info("Sign in to react.");
      return;
    }
    // Server actions run one at a time, so the last answer is the final one
    if (pending.current === 0) confirmed.current = summary;
    pending.current += 1;
    write(applyReaction(summary, type));
    try {
      const result = await setProjectReaction({ projectId: project.id, type });
      if (result?.data) {
        confirmed.current = result.data;
        qc.invalidateQueries({ queryKey: projectKeys.likes(project.id) });
      } else {
        toast.error(
          getActionError(result) ?? "Couldn't save your reaction. Try again.",
        );
      }
    } catch (error) {
      console.error("Error saving reaction:", error);
      toast.error("Couldn't save your reaction. Try again.");
    } finally {
      pending.current -= 1;
      if (pending.current === 0 && confirmed.current) write(confirmed.current);
    }
  };

  return { summary, react };
}

/** Comment mutations refresh that project's comments and the feed counts. */
function useCommentMutation<TInput>(
  projectId: string,
  action: (input: TInput) => Promise<Parameters<typeof getActionError>[0]>,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: TInput) => {
      const result = await action(input);
      const error = getActionError(result);
      if (error) throw new Error(error);
      return result;
    },
    onError: (err) => toast.error(err.message),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: projectKeys.comments(projectId) });
      qc.invalidateQueries({ queryKey: ["projects", "feed"] });
    },
  });
}

export const useCreateComment = (projectId: string) =>
  useCommentMutation(projectId, (content: string) =>
    createComment({ projectId, content }),
  );

export const useDeleteComment = (projectId: string) =>
  useCommentMutation(projectId, (commentId: string) =>
    deleteComment({ commentId }),
  );
