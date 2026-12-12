# Comments and notifications (backlog 15–19) — implementation plan

Brings LinkedIn-style relevance sorting, member headlines, `@mentions`
autocomplete, richer visitor notifications, and single-item read state to
comments and the notification bell.

**Non-negotiables:**

- Keep client components zod-free (`constants.ts` for values; `schemas.ts` for
  forms and server validation).
- Derive actor identity strictly from `ctx.user` / `getSessionUser()` — never
  trust client-sent user IDs or mention IDs without verifying project/thread
  participation on the server.
- Never expose member emails or Clerk `userId`s in comment, participant, or
  notification payloads.
- Use `db-change` workflow (`db/schema.ts` → `npm run db:generate` → owner runs
  `npm run db:migrate`) and keep static page shells intact (`<Suspense>` for
  per-user reads, `"use cache"` for shared reads).

---

## Phase 1: Database schema & migration (`db/schema.ts`, `db/relations.ts`)

- [x] **Add `Users.headline` column:** Nullable `varchar("headline", { length: 120 })`
      on `users` in `db/schema.ts` for the member's optional one-line bio shown under
      their name in comments.
- [x] **Add `CommentMentions` table:** `comment_mentions` (`id` uuid PK,
      `commentId` uuid FK -> `comments.id` `onDelete: "cascade"`, `mentionedUserId`
      integer FK -> `users.id` `onDelete: "cascade"`, `createdAt` timestamp), with
      unique `(commentId, mentionedUserId)` and index `(mentionedUserId, createdAt)`.
- [x] **Add `NotificationReads` table:** `notification_reads` (`id` uuid PK,
      `userId` integer FK -> `users.id` `onDelete: "cascade"`, `notificationId`
      `varchar(160)` not null, `readAt` timestamp defaultNow not null), with unique
      `(userId, notificationId)` and index `(userId, readAt)`.
- [x] **Update `db/relations.ts` and generate migration:** Run `npm run db:generate`,
      review the generated SQL in `db/migrations/`, and verify `npm run typecheck`,
      `npm run lint`, and `npm run format:check`. **Owner applies `npm run db:migrate`**
      before Phase 2+ queries run against Neon.

---

## Phase 2: "Most relevant" comment sorting (15) & User headline (16)

- [ ] **Comment sort order (`15`):**
  - Add `COMMENT_SORTS` (`relevant` default, `recent`) and `DEFAULT_COMMENT_SORT`
    to `features/projects/constants.ts`.
  - Update `getProjectCommentsPage`, `getProjectCommentsFirstPage`,
    `getProjectComments`, and `GET /api/projects/[id]/comments` to accept
    `sort?: CommentSort`.
  - Implement deterministic `"relevant"` SQL scoring (combining comment reactions,
    reply count, and deterministic epoch recency without `now()` so `"use cache"`
    and keyset cursor pagination stay stable across pages).
  - Add a semantic sort selector (`Most relevant` / `Most recent`) in
    `CommentsSection.tsx` wired to `useProjectComments(projectId, sort, initialPage)`.
- [ ] **Member headline (`16`):**
  - Add `headline: string | null` to `Viewer` (`lib/auth.ts`, `GET /api/users`)
    and `ProjectComment["author"]` (`features/projects/types.ts`,
    `features/projects/queries.ts`).
  - Render `author.isOwner ? ownerHeadline : (author.headline || "Member since …")`
    in `CommentItem.tsx`.
  - Add `headlineSchema` (`features/users/schemas.ts`), `USER_HEADLINE_MAX`
    (`features/users/constants.ts`), and `updateHeadline` (`authActionClient` +
    `enforceLimit` + `updateTag(USERS_TAG)`) in `features/users/actions.ts`.
  - Add a lazy-loaded `EditHeadlineDialog` (`react-hook-form` + `zodResolver`)
    triggered from `MeMenu.tsx`, updating `userKeys.me` and `projectKeys.all`.
- [ ] **Verify Phase 2:** Add/update DB & unit tests in
      `features/projects/queries.test.ts` (`relevant` vs `recent` order + paging) and
      verify `format:check`, `typecheck`, `lint`, and `npm test -- features/projects/ features/users/`.

---

## Phase 3: `@mentions` autocomplete & persistence (17)

- [ ] **Thread/project participant query:** Add `getCommentParticipants(projectId)`
      in `features/projects/queries.ts` + `GET /api/projects/[id]/participants`
      returning only public participant fields (`id`, `name`, `image`, `headline`,
      `isOwner`) for signed-in commenters on that project.
- [ ] **Mention parsing & server-side persistence:**
  - Add `extractMentionIds` / `syncCommentMentions` in
    `features/projects/lib/comment-writes.ts` so `insertComment` and
    `updateCommentText` verify mentioned user IDs are real project/thread
    participants (matching `@Name` in content) and keep `comment_mentions` synced.
  - Ensure `createComment` / `editComment` accept optional `mentionUserIds`
    without changing client bundle zod boundaries.
- [ ] **Autocomplete UI in `CommentComposer.tsx` & highlight in `CommentItem.tsx`:**
  - Detect `@<query>` at the caret and open an accessible suggestion popover
    (`role="listbox"`, `ArrowUp`/`ArrowDown`/`Enter`/`Tab`/`Escape`, click pick)
    displaying participant avatar, name, headline, and `Author` badge.
  - Highlight known participant mentions reliably in `CommentItem.tsx`.
- [ ] **Verify Phase 3:** Add tests in
      `features/projects/lib/comment-writes.test.ts` covering mention persistence,
      edit sync, and non-participant filtering; run `format:check`, `typecheck`,
      `lint`, and targeted `npm test`.

---

## Phase 4: Expanded visitor notifications (18) & Single-item read (19)

- [ ] **More visitor notifications (`18`):**
  - Extend `ActivityKind` / `ACTIVITY_ICONS` cleanly for comment reactions
    (`comment_reaction`) and `@mentions` (`mention`), or map notification kinds
    explicitly in `features/notifications/`.
  - Update `features/notifications/queries.ts` (`readNotifications`) for
    visitors to include:
    1. Owner's reactions (`CommentReactions` where reactor is `ownerClerkId`) to
       comments authored by the visitor.
    2. Non-self `@mentions` (`CommentMentions` where `mentionedUserId = user.id`
       and the comment is not hidden).
    3. Deduplicate when a single reply both answers and mentions the visitor.
- [ ] **Mark single notifications read (`19`):**
  - Remove auto-`markNotificationsSeen()` on opening `NotificationBell.tsx`
    (`useNotifications.open` only refreshes).
  - Query `NotificationReads` in `readNotifications` so an item is `unread` iff
    `Date.parse(item.at) > seenAt && !readSet.has(item.id)`.
  - Replace/upgrade `features/notifications/actions.ts` with
    `markNotificationRead` (single `notificationId`) and `markAllNotificationsRead`
    (updates `Users.notificationsSeenAt` and clears prior `notification_reads`
    rows for that user).
  - Update `NotificationBell.tsx` (header **"Mark all read"** button when
    `unread > 0`) and `NotificationList.tsx` (clicking an item marks it read;
    adjacent sibling button to mark a single row read without navigating, no
    nested interactive elements).
- [ ] **Update `app/(routes)/privacy/page.tsx`:** Document member headlines,
      comment-reaction and `@mention` notifications, and per-item read markers; bump
      `LAST_UPDATED`.
- [ ] **Verify Phase 4:** Expand `features/notifications/queries.test.ts` to test
      owner comment reactions, `@mentions`, reply+mention deduplication, single-item
      reads, and "Mark all read"; run `format:check`, `typecheck`, `lint`, and
      `npm test -- features/notifications/`.

---

## Phase 5: Full verify gate, visual check & backlog update

- [ ] **Run full verify gate:** `npm run typecheck`, `npm run lint`,
      `npm run format:check`, `npm test`, `npm run build`, and `first-load-js.mjs`
      on `/`, `/projects`, `/projects/[id]`, `/profile`, `/privacy`.
- [ ] **Headless Chrome visual & console check:** Verify comments sort toggle,
      comment items/headlines, `MeMenu`, and notification bell across `390px`,
      `768px`, and `1280px` in light & dark mode with zero console errors and zero
      horizontal overflow.
- [ ] **Update backlog:** Move tasks **15–19 (Comments and notifications)** under
      **Already built** in [`docs/plans/project-posts-backlog.md`](file:///c:/dev/personal/linkedin-portfolio/docs/plans/project-posts-backlog.md).
