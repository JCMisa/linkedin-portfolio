# Member Profiles — Implementation Plan

**Goal:** Give the portfolio owner private `/admin/users/[id]` profile pages showing each signed-in member's identity (name, photo, email, joined date, remaining voice calls) and their comments, reactions, and shares, with owner-only links from `/admin`, the activity feed, and comment authors.

**Non-negotiables & constraints:**

- **Owner-only (404 for everyone else):** Every page, query, and `/api/admin/*` route calls `assertOwner()` itself (returning 404 when signed out or non-owner). Never expose Clerk `userId` in props, URLs, or API JSON.
- **Zero visitor leakage & `noindex`:** `/admin/users/[id]` lives under `app/admin/layout.tsx` (`robots: { index: false, follow: false }`, never in `app/sitemap.ts`). Public comment threads (`CommentItem.tsx`) only render `<Link href="/admin/users/...">` when `isAdmin` is true on the client, keeping static shells and visitor DOM free of `/admin` links.
- **No nested interactive elements:** In `ActivityRow`, never nest a member `<Link>` inside another `<Link>`; keep separate sibling links for the actor (`memberHref`) and the target (`activityLink`).
- **Keyset pagination:** Use `useMorePages` + `<ListEnd>` + `adminListRoute` so large comment/reaction/share histories load in cursor batches consistently with `/admin/users` and `/admin/activity`.

---

## Phase 1: Member profile queries, pagination API & database tests

- [x] **Add URL helpers, tab constants & query schema:**
  - In [`features/admin/constants.ts`](file:///c:/dev/personal/linkedin-portfolio/features/admin/constants.ts), add `MEMBER_TABS` (`comments`, `reactions`, `shares`), `parseMemberTab(value)`, and `memberHref(userId, tab?)`.
  - In [`features/admin/schemas.ts`](file:///c:/dev/personal/linkedin-portfolio/features/admin/schemas.ts), add `adminMemberActivityQuerySchema` (`userId` positive integer, `tab`, `cursor` supporting microsecond timestamp + UUID).
- [x] **Create server-only member queries** ([`features/admin/member-queries.ts`](file:///c:/dev/personal/linkedin-portfolio/features/admin/member-queries.ts)):
  - Export `assertOwner()` + `connection()` guarded entrypoints `getMemberProfile(userId)`, `getMemberComments({ userId, cursor })`, `getMemberReactions({ userId, cursor })`, and `getMemberShares({ userId, cursor })` backed by inner `read*` helpers (taking `ownerClerkId`) for rollback-safe DB tests.
  - `getMemberProfile(userId)` returns identity (`id`, `name`, `email`, `image`, `joinedAt`, `callsLeft`, `isOwner`) and totals (`comments`, `reactions`, `shares`, `messages`, `calls`, `hiddenComments`), or `null` when missing.
  - `getMemberComments`, `getMemberReactions`, and `getMemberShares` join `Projects` (`id`, `title`) and return 30-item keyset-paginated batches (`nextCursor`).
- [x] **Create pagination route handler** (`app/api/admin/member-activity/route.ts`):
  - Wrap with `adminListRoute(adminMemberActivityQuerySchema, ...)` to serve subsequent comment/reaction/share batches (`Cache-Control: private, no-store`).
- [x] **Add database tests** (`features/admin/member-queries.test.ts`):
  - Test with `withRollback` + `test/fixtures.ts`: missing user returns `null`, Clerk `userId` is never returned, counts include replies and hidden comments, and keyset pagination across comments/reactions/shares handles timestamp ties cleanly.
- [x] **Verify Phase 1:** `npm run format:check`, `npm run typecheck`, `npm run lint`, and `npm test -- features/admin/member-queries.test.ts`.

---

## Phase 2: `/admin/users/[id]` page, tabs, infinite lists & loading skeleton

- [x] **Build member profile UI components** (`features/admin/components/MemberProfile.tsx`):
  - `MemberHeader`: back link (`All members` → `/admin/users`), `<PersonAvatar>`, name, `You` badge (when `isOwner`), email, joined date, remaining calls pill + `<GrantCalls>`, and summary stat tiles (Comments, Reactions, Shares, Messages/Calls).
  - `MemberTabs`: URL-driven `?tab=` navigation (`Comments`, `Reactions`, `Shares`) with counts.
  - Row lists (`MemberCommentsRows`, `MemberReactionsRows`, `MemberSharesRows`) reusing `<ReactionIcon>`, `REACTION_LABELS`, `SHARE_CHANNEL_LABELS`, `<CommentDeleteButton>`, `EmptyState`, and `MemberProfileSkeleton`.
- [x] **Wire infinite batch lists** ([`features/admin/hooks.ts`](file:///c:/dev/personal/linkedin-portfolio/features/admin/hooks.ts) & [`features/admin/components/AdminLists.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/admin/components/AdminLists.tsx)):
  - Add `adminKeys.memberActivity(userId, tab)` and `MemberCommentsList`, `MemberReactionsList`, `MemberSharesList` using `useMorePages` + `<ListEnd>`.
- [x] **Create route & skeleton** (`app/admin/users/[id]/page.tsx` & `app/admin/users/[id]/loading.tsx`):
  - Call `await assertOwner()`, validate `id` as a positive 32-bit integer (otherwise `notFound()`), call `notFound()` when `getMemberProfile(id)` is `null`, and export `metadata` with `title: "Member profile"` and `robots: { index: false, follow: false }`.
- [x] **Keep sidebar nav highlighted on detail routes:**
  - Update [`AdminNav.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/admin/components/AdminNav.tsx) active check to match nested paths (`pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`))`).
- [x] **Verify Phase 2:** `npm run format:check`, `npm run typecheck`, and `npm run lint`.

---

## Phase 3: Owner-only member links across `/admin`, Activity feed & Comment authors

- [x] **Link from `/admin` tables and lists:**
  - [`Members.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/admin/components/Members.tsx): link member names in `MembersTable` to `memberHref(m.id)`; add `userId: Users.id` to `getRecentComments` ([`users-queries.ts`](file:///c:/dev/personal/linkedin-portfolio/features/admin/users-queries.ts)) and link author names in `CommentsList` to `memberHref(c.userId)`.
  - [`PostDetail.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/admin/components/PostDetail.tsx): update `TopEngagers` links from `usersHref({ q: e.name })` to `memberHref(e.id)`.
  - [`HiddenComments.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/admin/components/HiddenComments.tsx): add `userId: Users.id` to `getHiddenComments` ([`posts-queries.ts`](file:///c:/dev/personal/linkedin-portfolio/features/admin/posts-queries.ts)) and link author names to `memberHref(c.userId)`.
- [x] **Link from Activity feed & owner notification bell:**
  - [`activity-queries.ts`](file:///c:/dev/personal/linkedin-portfolio/features/admin/activity-queries.ts): add `userId: number | null` to `ActivityEvent` across all union branches (`null` for anonymous shares and legacy voice calls).
  - [`activity.ts`](file:///c:/dev/personal/linkedin-portfolio/features/admin/activity.ts): point `kind === "member"` in `activityLink` straight to `memberHref(Number(event.id))`.
  - [`Activity.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/admin/components/Activity.tsx): split `ActivityRow` so the actor name/avatar links to `memberHref(event.userId)` (when non-null) and the action/quote/time links to `activityLink(event)` without nested `<a>` tags.
  - Update [`activity-queries.test.ts`](file:///c:/dev/personal/linkedin-portfolio/features/admin/activity-queries.test.ts) to assert `userId` on signed-in and anonymous events.
- [x] **Link from comment authors (owner only):**
  - [`CommentItem.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/projects/components/CommentItem.tsx): when `isAdmin && !pending`, render `author.name` as `<Link href={`/admin/users/${author.id}`}>`; visitors continue to see a plain `<span>`.
- [x] **Verify Phase 3:** `npm run format:check`, `npm run typecheck`, `npm run lint`, and `npm test -- features/admin/activity-queries.test.ts`.

---

## Phase 4: Full verification, security/SEO audit, visual check & backlog update

- [x] **Run full verify gate:** `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, `npm run build`, and `first-load-js.mjs` on `/` and `/projects/<id>` confirming **0 KB** admin leakage into public bundles.
- [x] **Security & SEO check:** Confirm unauthenticated requests to `/admin/users/1` and `/api/admin/member-activity?userId=1&tab=comments&cursor=...` return 404, `robots` is `noindex, nofollow`, and `/sitemap.xml` excludes `/admin`.
- [x] **Headless Chrome visual & console check:** Inspect `/admin/users`, `/admin/users/<id>`, `/admin/activity`, and `/projects/<id>` at `390px`, `768px`, and `1280px` (light & dark); confirm zero console/hydration errors and zero horizontal overflow. (Unauthenticated `/admin/*` returned the 404/`noindex` shell; `/projects/<id>` passed all 6 viewport/mode checks with 0 errors and 0 overflow.)
- [x] **Update backlog:** Log **Member profiles** under **Already built** in [`docs/plans/project-posts-backlog.md`](file:///c:/dev/personal/linkedin-portfolio/docs/plans/project-posts-backlog.md).
