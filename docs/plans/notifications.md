# In-app notifications and activity: implementation plan

Status: **Phases 1 to 4 done** (plan written 2026-12-03, revised the same
day: no email). Tick each phase and add a "Notes" line as it lands, so a fresh
session can pick up from here.

Goal: a bell in the navbar for every signed-in person. Visitors see when the
owner replied to them; the owner sees what visitors did (reactions,
comments, replies, shares, messages, feedback, sign-ups). The owner also
gets a full, filterable activity list in `/admin`. Links open the exact
comment or reply.

How to start a phase in a new session: _"Read docs/plans/notifications.md
and do Phase N."_

---

## Where things stand today

- **Admin "Latest activity"** (`getAdminOverview` in
  `features/admin/queries.ts`, `RecentActivity` in `OverviewCards.tsx`):
  seven separate queries (members, reactions, comments and replies, shares,
  messages, feedback, voice calls), merged in JavaScript and cut to a few
  items. There's no paging, no filter and no page of its own. Verbs come
  from `activityVerb` (`features/projects/lib/post.ts`).
- **Activity rows:** `likes.created_at` is the first reaction (changing type
  only moves `updated_at`), `comments` (`parentId` null = top level,
  `hidden_at`), `project_shares` (`userId` null = anonymous), `users`,
  `concerns` (messages and voice calls), `feedback`.
- **Replies** are one level deep. `insertComment`
  (`features/projects/lib/comment-writes.ts`) attaches a reply-to-a-reply to
  the top-level comment. It reads the comment being replied to, but nothing
  records it, so "who was this reply for" is lost.
- **Deep links:** `CommentsSection` scrolls to `#comment-<id>` only if that
  comment is already loaded. That means one of the first 10 top-level
  comments, and never a reply inside a collapsed thread.
- **Navbar** (`components/layout/Navbar.tsx`, client) shows Clerk's
  `UserButton` when signed in. `useCurrentUser()` gives `isAdmin`.
- **Admin lists** page with `useMorePages` (`hooks/use-more-pages.ts`) after
  a server-rendered first batch, and refresh with `useRefreshAdmin()`.
  `AdminNav` supports a number badge per section.
- **Owner's other accounts** can't be told apart from visitors (only
  `OWNER_CLERK_USER_ID` is known), so their activity shows like anyone's.
- **Email stays as it is:** only contact messages email the owner. This
  plan sends no email.

---

## Decisions (change them before starting if you disagree)

1. **Notifications are read from the existing rows, not copied into a
   new table.** The owner's feed is the activity itself; a visitor's feed is
   the owner's replies to them. Deleting a comment, a reaction or an
   account removes its notification automatically, and there's nothing to
   clean up. Two new columns make it work:
   - `users.notificationsSeenAt`: when this person last opened the bell.
     "Unread" means newer than that.
   - `comments.replyToId`: the comment a reply answers (set by
     `insertComment`, `on delete set null`). For older replies, which don't
     have it, the top-level comment's author counts as the person replied to.
2. **One activity feed, two views.** A single paged query (`getActivityPage`)
   feeds both the owner's bell (newest 20) and `/admin/activity` (everything,
   with filters). `getAdminOverview` keeps its own small "Latest activity"
   for now, with a "See all activity" link.
3. **What the owner sees:** new reactors, comments, replies, shares
   (anonymous ones as "Someone shared …"), contact messages, voice calls,
   feedback and new members. The owner's own account is left out. Hidden
   comments show, marked "hidden".
4. **What a visitor sees:** the owner's replies to their comments and
   replies. Owner reactions to their comments and @mentions aren't included
   for now; they can be added to the same query later.
5. **Where each item links:**

   | Item                | Link                          |
   | ------------------- | ----------------------------- |
   | Comment, reply      | `/projects/[id]?comment=<id>` |
   | Reaction, share     | `/admin/posts/[id]`           |
   | Message, voice call | `/admin/inbox`                |
   | Feedback            | `/admin/feedback`             |
   | New member          | `/admin/users`                |

   A visitor's items always link to the reply.

6. **The bell:** in the navbar for anyone signed in, on desktop and phones,
   with an unread count (shown as "9+" above 9). It opens a popover (a sheet
   on phones) with the newest 20, unread ones tinted. Opening it marks
   everything seen, as on LinkedIn. It refreshes when the window regains
   focus and every 2 minutes while the tab is visible; nothing is pushed.
   Signed-out visitors don't download its code.
7. **`/admin/activity`:** a new admin section ("Activity" in `AdminNav`).
   It has filter pills (All · Reactions · Comments · Shares · Messages ·
   Feedback · Members) kept in the URL (`?kind=`), batches of 30 with
   infinite scroll, rows grouped by day ("Today", "Yesterday", "Dec 1") in
   `Asia/Manila`, and each row links as in Decision 5. Every query calls
   `assertOwner()`.
8. **The link opens the comment first:** `/projects/[id]?comment=<id>`. The
   project page stays prerendered: a small client part reads the parameter,
   loads that comment's thread and shows it above the others, highlighted,
   with the reply visible. If the comment is gone, it says so.

---

## Phase 1: Activity feed and `/admin/activity` ☑

**Model: Opus · thinking: medium** (a paged union across six tables)

- `getActivityPage({ cursor, kinds, limit })` in
  `features/admin/activity-queries.ts`: server-only, uncached, calls
  `assertOwner()`. It's a `union all` of the event sources with the same
  columns (kind, id, at, who, image, project, extra), ordered by `(at, id)`
  with a keyset cursor (`lib/keyset.ts`), so 30 rows come back in one round
  trip. Leave out the owner's own rows. Before writing it, check that each
  source has an index on its time column.
- An inner, owner-check-free version for tests. Database tests
  (`withRollback`) check the order across tables, the paging without gaps
  or repeats, each kind filter, the owner exclusion, anonymous shares and
  hidden comments.
- `app/admin/activity/page.tsx` with its `loading.tsx`, the filter pills,
  rows grouped by day, `useMorePages` for the next batches, and an
  `EmptyState` per filter. Add "Activity" to `ADMIN_SECTIONS`, and "See all
  activity" under the overview's "Latest activity".
- `app/api/admin/activity/route.ts` for the next batches (owner only, zod
  params), like the other admin lists.

**Done when** the page pages through real data with each filter at 390 and
1280 in light and dark, the tests pass, and `verify` passes.

**Notes (2026-12-03):** `features/admin/activity-queries.ts`
(`getActivityPage` → `readActivityPage({ ownerClerkId })` for tests), one
drizzle `unionAll` of only the sources the filter needs, ordered by
`(at, kind, id)` with a `"<time>|<kind>|<id>"` cursor (as in the inbox).
Event kinds and filters live in `constants.ts` (`ACTIVITY_KINDS`,
`ACTIVITY_FILTERS`); row words and links in `features/admin/activity.ts`
(`activityText`, `activityLink`), reusable by the bell. Feedback is dated by
`updated_at` (an edit sends it back to review). Index check: only
`concerns.created_at` has its own index, so Phase 2's migration adds the
rest. The tables are small today, so nothing is slow meanwhile. The
screenshot tool can't sign in as the owner, so the owner checks the page
by hand.

---

## Phase 2: The two new columns ☑

**Model: Sonnet · thinking: medium** (use the `db-change` skill)

- `users.notificationsSeenAt` (nullable timestamp) and `comments.replyToId`
  (nullable uuid, FK to `comments.id`, `on delete set null`, indexed).
  Generate the migration and review the SQL. **The owner runs
  `npm run db:migrate`.**
- In the same migration, time indexes for the activity feed (Phase 1
  found them missing): `users.createdAt`, `likes.created_at`,
  `comments.created_at`, `project_shares.created_at`,
  `contact_inquiries.created_at`, `feedback.updated_at`.
- `insertComment` stores `replyToId`: the id the reply was written to, even
  when `parentId` is moved up to the top-level comment.
- Database tests: a reply to a reply keeps both ids; deleting the answered
  reply leaves the newer reply in place with `replyToId` cleared.

**Done when** the tests pass, the migration SQL is reviewed, and `verify`
passes.

**Notes (2026-12-03):** migration `0016_dizzy_living_mummy.sql` (two
columns, one FK, seven indexes, no drops) is applied and `verify` passes
(87 tests; first-load JS unchanged, `/` 330 KB). The reply box used to send
the thread's top-level id even when answering a reply, so it now sends the
answered comment as `parentId`, plus a client-only `threadId` for the
optimistic cache (`useCreateComment`).

---

## Phase 3: The bell ☑

**Model: Sonnet · thinking: medium**

- `getMyNotifications(user)` in `features/notifications/queries.ts`. For the
  owner it returns the newest 20 from `getActivityPage`; for a visitor, the
  owner's replies whose `replyToId` comment (or, without one, the top-level
  comment) is theirs. Both return the unread count since
  `notificationsSeenAt`. Visitors get the reply's excerpt but never hidden
  text, and no other person's data. Add database tests for both views and
  for the unread count.
- `GET /api/notifications` (signed in; 401 otherwise) and a
  `markNotificationsSeen` action (`authActionClient`, own row only).
- `NotificationBell` in the navbar (desktop and the ☰ area on phones): a
  bell with a badge (`aria-label` "Notifications, 2 unread"), the popover
  or sheet list, `EmptyState`, unread tint, and the refresh rules from
  Decision 6. Load it with `next/dynamic` only when signed in.
- Measure first-load JS on `/` before and after (reference about 330 KB).

**Done when** a test account's bell counts the owner's reply and clears when
opened, the owner's bell lists visitor activity, both look right at 390 and
1280 in light and dark, and `verify` passes.

**Notes (2026-12-03):** `features/notifications/` (`getMyNotifications` →
`readNotifications(user, ownerClerkId)` for tests; rows arrive ready to
show, so the client has no per-kind logic beyond the icon, now in
`features/admin/activity-icons.ts`). Unread is counted within the newest 20,
which is more than the "9+" badge needs. Opening refetches, then marks seen;
rows stay tinted until the next refresh. Hidden replies never reach
visitors. Nav items are `xl:w-18 2xl:w-20` so the owner's right side still
fits. The privacy page already mentions the "last opened" time. `verify`
passes (90 tests; first-load JS unchanged). Looks checked with sample data
at 390, 768, 1024 and 1280; **the signed-in flow with real accounts is the
owner's to check.**

---

## Phase 4: Opening the comment ☑

**Model: Sonnet · thinking: medium**

- `GET /api/comments/[id]`: one comment with its thread (the top-level comment
  and its replies up to and including the target), with the same
  hidden-text rules as the other comment reads.
- On the project page, a client component under `<Suspense>` reads
  `?comment=`, loads it, and shows that thread first with a highlight,
  scrolled into view. The prerendered shell must not change: check that
  the build still lists `/projects/[id]` as prerendered.
- Point the bell's and `/admin/activity`'s comment links here.

**Done when** a link to a reply deep in a long thread opens with it visible,
a deleted one shows a short "no longer available" note, and `verify` passes.

**Notes (2026-12-03):** `GET /api/comments/[id]` returns the top-level
comment's thread; the replies come from the existing replies route with
`?through=<reply id>` (first batch reaches that reply plus one more), so
paging, reactions, edits and deletes work as in any thread.
`ProjectDiscussion` reads `?comment=` under `<Suspense>`;
`CommentsSection` shows that thread first (not twice), `CommentItem` tints
and scrolls to the target. "Copy link" now writes `?comment=` (old
`#comment-` links still scroll). The bell and activity links already used
it. `verify` passes (94 tests; project pages still prerendered; first-load
JS unchanged). Checked signed out on real comments at 390 and 1280; **replying
and reacting inside a linked thread, signed in, is the owner's to check.**

---

## Phase 5: Privacy, docs and wrap-up ☐

**Model: Sonnet · thinking: low**

- Privacy page: the bell shows people the owner's replies to them, and the
  owner sees visitor activity (as the admin dashboard already does); the
  "last seen" time is stored with the account.
- README features, `.claude/rules/` (where notifications and the activity
  feed live, "read from the rows, don't copy them"), and the verify
  skill's bundle numbers.
- Backlog: move this to "Already built", add the follow-ups (email
  notifications once a domain is verified in Resend; owner reactions and
  @mentions as visitor notifications; marking single items read), and
  archive this plan.

**Done when** `verify` passes and the owner has the list of manual checks:
migrate, deploy, reply to a test account's comment and see its bell, react
from the test account and see the owner's bell and `/admin/activity`.
