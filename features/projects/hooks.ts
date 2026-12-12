"use client";

import { useUser } from "@clerk/nextjs";
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { useMorePages } from "@/hooks/use-more-pages";
import { getActionError } from "@/lib/action-result";
import { fetchJson, HttpError } from "@/lib/fetch-json";
import {
  createComment,
  deleteComment,
  editComment,
  setCommentHidden,
  setCommentReaction,
} from "./actions/comments";
import { setProjectReaction } from "./actions/reactions";
import { recordShare } from "./actions/shares";
import {
  DEFAULT_COMMENT_SORT,
  type CommentSort,
  type ReactionType,
  type ShareChannel,
} from "./constants";
import {
  applyReaction,
  type ReactionCount,
  type ReactionSummary,
} from "./lib/reactions";
import type { ProjectCategory } from "./schemas";
import type {
  CommentParticipant,
  LinkedThread,
  OptimizedProject,
  ProjectComment,
  ProjectEngagement,
  ProjectGridItem,
  ThreadComment,
} from "./types";
import { useCurrentUser } from "@/features/users/hooks";

type Filters = { q?: string; category?: ProjectCategory | null };
type FeedPage = { items: OptimizedProject[]; nextCursor: string | null };
type GridPage = {
  items: ProjectGridItem[];
  nextCursor: string | null;
  /** Matches in total; only on the first page. */
  total: number | null;
};

export const projectKeys = {
  all: ["projects"] as const,
  feed: (f: Filters) =>
    ["projects", "feed", f.q ?? "", f.category ?? null] as const,
  search: (f: Filters) =>
    ["projects", "search", f.q ?? "", f.category ?? null] as const,
  /** Top-level comments; also the prefix of every reply list below it. */
  comments: (projectId: string) => ["projects", projectId, "comments"] as const,
  commentListPrefix: (projectId: string) =>
    ["projects", projectId, "comments", "list"] as const,
  commentList: (projectId: string, sort: CommentSort = DEFAULT_COMMENT_SORT) =>
    ["projects", projectId, "comments", "list", sort] as const,
  participants: (projectId: string) =>
    ["projects", projectId, "participants"] as const,
  replies: (projectId: string, commentId: string) =>
    ["projects", projectId, "comments", "replies", commentId] as const,
  /** The threads opened by "?comment=" links. */
  linked: (projectId: string) =>
    ["projects", projectId, "comments", "linked"] as const,
  likes: (projectId: string) => ["projects", projectId, "likes"] as const,
  engagement: (projectId: string) =>
    ["projects", projectId, "engagement"] as const,
};

export type CommentsPage = {
  items: ThreadComment[];
  nextCursor: string | null;
  /** Comments and replies the viewer can count; only on the first batch. */
  total?: number;
};
export type RepliesPage = {
  items: ProjectComment[];
  nextCursor: string | null;
};

/** Comments posted here but not saved yet have an id starting with this. */
export const PENDING_COMMENT = "pending-";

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

/** A comment from JSON with its Date fields restored. */
function reviveComment<T extends ProjectComment>(comment: T): T {
  const lastReply =
    "lastReply" in comment && comment.lastReply
      ? { lastReply: reviveComment(comment.lastReply as ProjectComment) }
      : {};
  return {
    ...comment,
    ...lastReply,
    createdAt: new Date(comment.createdAt),
    editedAt: comment.editedAt && new Date(comment.editedAt),
    author: {
      ...comment.author,
      memberSince: new Date(comment.author.memberSince),
    },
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
 * The /projects grid: when unfiltered, renders `firstPage` from the static
 * page immediately and loads later batches via `useMorePages`. When `q` or
 * `category` is active, searches `/api/projects/search`.
 */
export function useProjectsGridList(
  firstPage: GridPage,
  filters: Filters,
  limit = 6,
) {
  const q = filters.q?.trim() ?? "";
  const category = filters.category ?? null;
  const isFiltered = Boolean(q || category);

  const unfiltered = useMorePages({
    queryKey: projectKeys.search({}),
    firstPage,
    itemKey: (project) => project.id,
    fetchPage: async (cursor) => {
      const page = await fetchJson<GridPage>(
        `/api/projects/search?${toSearchParams({ cursor, limit })}`,
      );
      return { ...page, items: page.items.map(withDates) };
    },
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
  });

  const filteredQuery = useProjectGrid({ q, category }, limit, isFiltered);

  if (!isFiltered) {
    return {
      projects: unfiltered.items,
      total: firstPage.total ?? unfiltered.items.length,
      list: unfiltered.list,
      batches: unfiltered.batches,
      isPending: false,
      isUpdating: false,
      isError: false,
      refetch: () => Promise.resolve(),
    };
  }

  const pages = filteredQuery.data?.pages ?? [];
  const projects = pages.flatMap((page) => page.items);
  return {
    projects,
    total: pages[0]?.total ?? projects.length,
    list: filteredQuery,
    batches: pages.length,
    isPending: filteredQuery.isPending,
    isUpdating: filteredQuery.isPlaceholderData && filteredQuery.isFetching,
    isError: filteredQuery.isError,
    refetch: () => filteredQuery.refetch(),
  };
}

/**
 * The /projects grid: batches of `limit` projects matching the filters,
 * loaded as the user scrolls. The first page carries the total match count.
 */
export function useProjectGrid(filters: Filters, limit = 8, enabled = true) {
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
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
  });
}

/**
 * A project's top-level comments, 10 per batch, sorted by `sort` (`relevant`
 * by default), each with its reply count and newest reply; `loadMore` adds
 * the next batch. `initialPage` (rendered on the server for the default sort)
 * shows without firing a mount request for signed-out visitors; signed-in
 * visitors refresh page 1 so their reactions and owner hidden comments show.
 */
export function useProjectComments(
  projectId: string,
  sort: CommentSort = DEFAULT_COMMENT_SORT,
  initialPage?: CommentsPage,
) {
  const { isSignedIn } = useUser();
  const [loadPublicMore, setLoadPublicMore] = useState(false);
  const fallback = sort === DEFAULT_COMMENT_SORT ? initialPage : undefined;
  const usePublicFallback = Boolean(fallback && !isSignedIn);

  const query = useInfiniteQuery({
    queryKey: projectKeys.commentList(projectId, sort),
    queryFn: async ({ pageParam }) => {
      const cursor =
        pageParam ??
        (usePublicFallback ? (fallback?.nextCursor ?? undefined) : undefined);
      const params = new URLSearchParams();
      if (sort !== DEFAULT_COMMENT_SORT) params.set("sort", sort);
      if (cursor) params.set("cursor", cursor);
      const qs = params.toString();
      const page = await fetchJson<CommentsPage>(
        `/api/projects/${projectId}/comments${qs ? `?${qs}` : ""}`,
      );
      return { ...page, items: page.items.map(reviveComment) };
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: !fallback || !!isSignedIn || loadPublicMore,
  });
  const loaded = !!query.data;
  const pages = loaded
    ? usePublicFallback && fallback
      ? [fallback, ...query.data.pages]
      : query.data.pages
    : fallback
      ? [fallback]
      : [];
  return {
    comments: pages.flatMap((page) => page.items),
    /** Comments and replies, from the first batch. */
    total: pages[0]?.total ?? 0,
    isLoading: query.isLoading && !fallback,
    hasMore: loaded ? query.hasNextPage : !!fallback?.nextCursor,
    /** False until the first batch has loaded (or a public fallback has more). */
    canLoadMore:
      (loaded || !!fallback?.nextCursor) && !query.isFetchingNextPage,
    isLoadingMore: query.isFetchingNextPage,
    loadMoreFailed: query.isFetchNextPageError,
    loadMore: () => {
      if (!loaded && usePublicFallback && fallback?.nextCursor) {
        setLoadPublicMore(true);
        return;
      }
      return query.fetchNextPage();
    },
  };
}

/**
 * A comment's replies, oldest first, 10 per batch ("See previous replies").
 * Nothing loads until `enabled` (the thread is opened). With `through` (a
 * linked reply), the first batch reaches that reply.
 */
export function useCommentReplies(
  projectId: string,
  commentId: string,
  enabled: boolean,
  through?: string,
) {
  const key = projectKeys.replies(projectId, commentId);
  return useInfiniteQuery({
    queryKey: through ? [...key, "through", through] : key,
    queryFn: async ({ pageParam }) => {
      const params = new URLSearchParams();
      if (pageParam) params.set("cursor", pageParam);
      else if (through) params.set("through", through);
      const page = await fetchJson<RepliesPage>(
        `/api/comments/${commentId}/replies?${params}`,
      );
      return { ...page, items: page.items.map(reviveComment) };
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled,
  });
}

/** Public profiles of commenters on a project (for `@mentions` autocomplete). */
export function useCommentParticipants(projectId: string, enabled: boolean) {
  return useQuery({
    queryKey: projectKeys.participants(projectId),
    queryFn: () =>
      fetchJson<CommentParticipant[]>(
        `/api/projects/${projectId}/participants`,
      ),
    enabled,
    staleTime: 60_000,
  });
}

const isNotFound = (error: unknown) =>
  error instanceof HttpError && error.status === 404;

/**
 * The thread a "?comment=<id>" link points into. `gone` when the comment was
 * deleted or belongs to another project. Cached in the shape of a comment
 * list, so reactions, edits and deletes update it like the others.
 */
export function useLinkedThread(projectId: string, commentId?: string) {
  const query = useInfiniteQuery({
    queryKey: [...projectKeys.linked(projectId), commentId],
    queryFn: async () => {
      const linked = await fetchJson<LinkedThread>(
        `/api/comments/${commentId}`,
      );
      return {
        projectId: linked.projectId,
        items: [reviveComment(linked.thread)],
      };
    },
    initialPageParam: null,
    getNextPageParam: () => undefined,
    enabled: !!commentId,
    retry: (failures, error) => !isNotFound(error) && failures < 1,
  });
  const page = query.data?.pages[0];
  // A 404 wins over rows still cached from before the delete
  const gone =
    isNotFound(query.error) || (!!page && page.projectId !== projectId);
  return {
    thread: gone ? undefined : page?.items[0],
    gone,
    failed: query.isError && !page,
    retry: () => query.refetch(),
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

/**
 * The project page's reactions and shares as this viewer sees them.
 * `initial` (rendered on the server, signed-out view) shows until the fetch
 * lands; like useProjectComments, it isn't passed as initialData.
 */
export function useProjectEngagement(
  projectId: string,
  initial: ProjectEngagement,
) {
  const { isSignedIn } = useUser();
  const query = useQuery({
    queryKey: projectKeys.engagement(projectId),
    queryFn: () =>
      fetchJson<ProjectEngagement>(`/api/projects/${projectId}/engagement`),
    enabled: !!isSignedIn,
  });
  return query.data ?? initial;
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
        qc.setQueryData<ProjectEngagement>(
          projectKeys.engagement(projectId),
          (data) => data && { ...data, sharesCount: data.sharesCount + 1 },
        );
      })
      .catch((error) => console.error("Error recording share:", error));
  };
}

/**
 * Shows a reaction change at once (`write`), saves it, and settles on the
 * server's answer, or rolls back if it refuses. Server actions run one at
 * a time, so after quick repeated clicks the last answer is the final one.
 */
function useReactionSync(
  current: ReactionSummary,
  write: (next: ReactionSummary) => void,
  save: (
    type: ReactionType | null,
  ) => Promise<{ data?: ReactionSummary } | undefined>,
  onSaved?: () => void,
) {
  const { user } = useUser();
  const pending = useRef(0);
  const confirmed = useRef<ReactionSummary>(null);

  return async (type: ReactionType | null) => {
    if (!user) {
      toast.info("Sign in to react.");
      return;
    }
    if (pending.current === 0) confirmed.current = current;
    pending.current += 1;
    write(applyReaction(current, type));
    try {
      const result = await save(type);
      if (result?.data) {
        confirmed.current = result.data;
        onSaved?.();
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
}

/**
 * The viewer's reaction on a feed post. The feed cache is the source of truth,
 * so the change shows at once in every filtered view and survives leaving the
 * page; it rolls back if the server refuses it.
 */
export function useProjectReaction(project: OptimizedProject) {
  const qc = useQueryClient();
  const summary: ReactionSummary = {
    myReaction: project.myReaction,
    total: project.reactionsCount,
    top: project.topReactions,
  };
  const react = useReactionSync(
    summary,
    (next) => patchFeedReaction(qc, project.id, next),
    (type) => setProjectReaction({ projectId: project.id, type }),
    () => {
      void qc.invalidateQueries({ queryKey: projectKeys.likes(project.id) });
      void qc.invalidateQueries({
        queryKey: projectKeys.engagement(project.id),
      });
    },
  );
  return { summary, react };
}

/**
 * The same on the project page, where the engagement query holds the state;
 * the feed's cached copy follows, so going back shows the change.
 */
export function useProjectPageReaction(
  projectId: string,
  engagement: ProjectEngagement,
) {
  const qc = useQueryClient();
  const key = projectKeys.engagement(projectId);
  return useReactionSync(
    engagement,
    (next) => {
      // A fetch still in flight must not overwrite this
      void qc.cancelQueries({ queryKey: key });
      qc.setQueryData<ProjectEngagement>(key, {
        ...next,
        sharesCount: engagement.sharesCount,
      });
      patchFeedReaction(qc, projectId, next);
    },
    (type) => setProjectReaction({ projectId, type }),
    () => qc.invalidateQueries({ queryKey: projectKeys.likes(projectId) }),
  );
}

function patchFeedReaction(
  qc: QueryClient,
  projectId: string,
  next: ReactionSummary,
) {
  patchFeedProject(qc, projectId, () => ({
    myReaction: next.myReaction,
    reactionsCount: next.total,
    topReactions: next.top,
  }));
}

type CommentPages = InfiniteData<{ items: (ProjectComment | ThreadComment)[] }>;

/**
 * Changes one comment wherever it is cached for the project: the top-level
 * list (also as a thread's newest reply) and any loaded reply list.
 */
function patchComment(
  qc: QueryClient,
  projectId: string,
  commentId: string,
  patch: (comment: ProjectComment) => Partial<ProjectComment>,
) {
  const one = <T extends ProjectComment | ThreadComment>(item: T): T => {
    if (item.id === commentId) return { ...item, ...patch(item) };
    if ("lastReply" in item && item.lastReply?.id === commentId) {
      return {
        ...item,
        lastReply: { ...item.lastReply, ...patch(item.lastReply) },
      };
    }
    return item;
  };
  qc.setQueriesData<CommentPages>(
    { queryKey: projectKeys.comments(projectId) },
    (data) =>
      data && {
        ...data,
        pages: data.pages.map((page) => ({
          ...page,
          items: page.items.map(one),
        })),
      },
  );
}

/** The viewer's reaction on a comment or reply, shown at once. */
export function useCommentReaction(projectId: string, comment: ProjectComment) {
  const qc = useQueryClient();
  const summary: ReactionSummary = {
    myReaction: comment.myReaction,
    total: comment.reactionsCount,
    top: comment.topReactions,
  };
  const react = useReactionSync(
    summary,
    (next) =>
      patchComment(qc, projectId, comment.id, () => ({
        myReaction: next.myReaction,
        reactionsCount: next.total,
        topReactions: next.top,
      })),
    (type) => setCommentReaction({ commentId: comment.id, type }),
  );
  return { summary, react };
}

/** Throws the action's error message so useMutation's onError gets it. */
async function run<T>(result: Promise<{ data?: T } | undefined>): Promise<T> {
  const settled = await result;
  const error = getActionError(settled);
  if (error || !settled?.data)
    throw new Error(error ?? "Something went wrong.");
  return settled.data;
}

/** What the composer sends: text and at most one attachment. */
export type NewComment = {
  content: string;
  /** The comment being replied to: a top-level comment or one of its replies. */
  parentId?: string;
  /** With `parentId`: the thread's top-level comment (for the cache only). */
  threadId?: string;
  image?: { url: string; publicId: string };
  gif?: { id: string; url: string };
  mentionUserIds?: number[];
};

/**
 * Posts a comment, or a reply when `parentId` is set.
 * It shows at once: a comment at the top of the list, a reply at the end of
 * its thread. It's removed again if the server refuses it.
 */
export function useCreateComment(projectId: string) {
  const qc = useQueryClient();
  const { user: me } = useCurrentUser();
  const key = projectKeys.comments(projectId);
  const listPrefix = projectKeys.commentListPrefix(projectId);

  return useMutation({
    mutationFn: ({ threadId: _threadId, ...input }: NewComment) =>
      run(createComment({ projectId, ...input })),
    onMutate: async ({ content, threadId, image, gif }) => {
      if (!me) return;
      await qc.cancelQueries({ queryKey: key });
      const snapshot = qc.getQueriesData({ queryKey: key });

      const draft: ProjectComment = {
        id: `${PENDING_COMMENT}${crypto.randomUUID()}`,
        parentId: threadId ?? null,
        content,
        imageUrl: image?.url ?? null,
        gifUrl: gif?.url ?? null,
        hidden: false,
        editedAt: null,
        createdAt: new Date(),
        author: {
          id: me.id,
          name: me.name,
          image: me.image,
          headline: me.headline,
          isOwner: me.isOwner,
          memberSince: new Date(),
        },
        reactionsCount: 0,
        topReactions: [],
        myReaction: null,
        mentions: [],
      };

      qc.setQueriesData<InfiniteData<CommentsPage>>(
        { queryKey: listPrefix },
        (data) =>
          data && {
            ...data,
            pages: data.pages.map((page, i) => ({
              ...page,
              total: page.total === undefined ? undefined : page.total + 1,
              items:
                i === 0 && !threadId
                  ? [
                      { ...draft, replyCount: 0, lastReply: null },
                      ...page.items,
                    ]
                  : page.items.map((item) =>
                      item.id === threadId
                        ? {
                            ...item,
                            replyCount: item.replyCount + 1,
                            lastReply: draft,
                          }
                        : item,
                    ),
            })),
          },
      );
      if (threadId) {
        // A linked thread shows the reply too
        qc.setQueriesData<InfiniteData<{ items: ThreadComment[] }>>(
          { queryKey: projectKeys.linked(projectId) },
          (data) =>
            data && {
              ...data,
              pages: data.pages.map((page) => ({
                ...page,
                items: page.items.map((item) =>
                  item.id === threadId
                    ? {
                        ...item,
                        replyCount: item.replyCount + 1,
                        lastReply: draft,
                      }
                    : item,
                ),
              })),
            },
        );
        qc.setQueriesData<InfiniteData<RepliesPage>>(
          { queryKey: projectKeys.replies(projectId, threadId) },
          (data) =>
            data && {
              ...data,
              pages: data.pages.map((page, i) =>
                i === data.pages.length - 1
                  ? { ...page, items: [...page.items, draft] }
                  : page,
              ),
            },
        );
      }
      return { snapshot };
    },
    onError: (error, _input, context) => {
      context?.snapshot.forEach(([k, data]) => qc.setQueryData(k, data));
      toast.error(error.message);
    },
    onSuccess: () =>
      patchFeedProject(qc, projectId, (item) => ({
        commentsCount: item.commentsCount + 1,
      })),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: key });
      void qc.invalidateQueries({
        queryKey: projectKeys.participants(projectId),
      });
    },
  });
}

/**
 * Edits, hides and deletes refresh the project's comments (and reply
 * lists); hiding and deleting also change the feed's comment counts.
 */
function useCommentChange<TInput>(
  projectId: string,
  action: (input: TInput) => Promise<{ data?: unknown } | undefined>,
  { countsChange }: { countsChange: boolean },
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: TInput) => run(action(input)),
    onError: (error) => toast.error(error.message),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: projectKeys.comments(projectId) });
      if (countsChange) {
        void qc.invalidateQueries({ queryKey: ["projects", "feed"] });
        void qc.invalidateQueries({
          queryKey: projectKeys.participants(projectId),
        });
      }
    },
  });
}

/** The author edits their comment's text, or removes its image or GIF. */
export const useEditComment = (projectId: string) =>
  useCommentChange(
    projectId,
    (input: {
      commentId: string;
      content: string;
      removeAttachment?: boolean;
      mentionUserIds?: number[];
    }) => editComment(input),
    { countsChange: false },
  );

/** The owner hides or shows a comment. */
export const useSetCommentHidden = (projectId: string) =>
  useCommentChange(
    projectId,
    (input: { commentId: string; hidden: boolean }) => setCommentHidden(input),
    { countsChange: true },
  );

/** Deletes a comment with its replies (author or owner). */
export const useDeleteComment = (projectId: string) =>
  useCommentChange(
    projectId,
    (commentId: string) => deleteComment({ commentId }),
    { countsChange: true },
  );
