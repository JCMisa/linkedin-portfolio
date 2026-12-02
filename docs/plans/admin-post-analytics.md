# Admin post analytics: implementation plan

Status: **in progress**, Phases 1–4 done (plan written 2026-12-01). Tick each phase and add a
"Notes" line as it lands, so a fresh session can pick up from here.

Goal: the owner can see how each project post performs (reactions by type,
comments, replies and shares over time, and who engages most) and can
moderate hidden comments, all inside `/admin`.

How to start a phase in a new session: _"Read
docs/plans/admin-post-analytics.md and do Phase N."_

---

## Where things stand today

- **Overview** (`app/admin/page.tsx`, `getAdminOverview` in
  `features/admin/queries.ts`): six stat tiles, a daily `TrendChart`, and
  `TopProjects` ranked by likes + comments in the window.
  - The tile says **"Likes"** but counts every reaction type.
  - **Comments** counts replies too, and hidden ones.
  - **Shares** aren't shown anywhere in `/admin`.
- **Ranges:** 7, 30 or 90 days (`?range=`). Days are bucketed in
  `Asia/Manila` (`ADMIN_TIME_ZONE`, the `localDate()` helpers).
- **Admin reads** are never cached, and every page and query calls
  `assertOwner()` itself.
- **Charts** are hand-rolled SVG (`TrendChart.tsx`, one series at a time in
  the accent colour). There's no chart library, and none should be added.
- **Comment moderation today:** `/admin/users` lists recent comments
  (`getRecentComments`, `AdminCommentsList`) with a delete button. It has no
  hide state and no filter.
- **Indexes that help:** `likes (projectId, type)`, `comments (projectId,
parentId, created_at)`, `project_shares (projectId, created_at)`.
- **Timestamps:** `likes.created_at` is when someone first reacted. Changing
  a reaction only moves `updated_at`, so "reactions over time" means new
  reactors.

---

## Decisions (change them before starting if you disagree)

1. **A new "Posts" section,** `/admin/posts`, holds a list of projects. Each
   project opens `/admin/posts/[id]` for its details. The overview gets only
   small fixes.
2. **Counts include everyone, the owner too.** The owner has several test
   accounts that can't be told apart, so filtering out "the owner" would only
   partly work. Anonymous shares count.
3. **Hidden comments count** in admin numbers and are marked as hidden.
4. **Reactions by type** are horizontal bars in one hue, with the emoji as
   each row's label. Six reaction colours would add nothing.
5. **Shares by channel** use the same bar style.
6. **Over time** reuses `TrendChart` with the series Reactions, Comments,
   Replies and Shares (one at a time, as today).
7. **No new tables.** Everything comes from existing rows. Post impressions
   are a separate backlog task.
8. **Overview tiles stay at six:** resume views and downloads share one
   tile (decided 2026-12-02), so Shares fits without an uneven row.
9. **Recent activity** shows at most 3 reactions, plus signed-in shares
   (anonymous ones have nobody to name).
10. **Use the `dataviz` skill** before writing chart code. Colours stay
    semantic tokens.

---

## Phase 1: Overview fixes ☑

**Model: Sonnet · thinking: medium**

Notes: done 2026-12-02.

- The metric key is now `reactions` everywhere, including the members list
  on `/admin/users` ("3 reactions").
- `METRICS` has 7 entries (all are chart series); the page shows 6 tiles,
  the last being "Resume views · N downloads" (`StatTile`'s `also` prop).
- `activityVerb(event, target?)` in `features/projects/lib/post.ts` now
  takes a project title, used by Recent activity ("finds ResuMe insightful",
  "replied to a comment on ResuMe").
- `TopProjects` still links to the public project page until Phase 3.
- `features/admin/queries.test.ts` checks the overview's totals, daily
  series, ranking and activity against the database (the test gives the
  transaction a stand-in `db.batch`, which only the HTTP client has).
- Checked with a temporary sample-data page at 390, 768, 1280 and 1600,
  light and dark. The real `/admin` with your data needs your look.

- Rename the "Likes" metric to **"Reactions"**: the label and unit in
  `METRICS`. Keep the key or rename it everywhere; don't leave both.
- Add a **"Shares"** metric: totals, daily series and a tile. The grid
  becomes 7 tiles, so check its columns at 390, 768 and 1280.
- `TopProjects`: rank by reactions + comments + shares, show the three
  numbers, and link each row to `/admin/posts/[id]` (Phase 3; until then,
  to the public project page).
- `RecentActivity`: include reactions and shares, with the same verbs as the
  feed's activity line (`activityVerb` in `features/projects/lib/post.ts`).

**Done when** the tiles and chart show reactions and shares correctly, the
numbers match a manual `count(*)` for one range, and `verify` passes.

---

## Phase 2: Posts list (`/admin/posts`) ☑

**Model: Sonnet · thinking: medium**

Notes: done 2026-12-02.

- Query: `getPostsAnalytics(range, sort)` in `features/admin/posts-queries.ts`
  (one SQL round trip: grouped subqueries per table, left-joined to
  `projects`). Rows carry `PostStat` (`current`, `previous`, `total`) for
  reactions, comments, replies and shares, plus `hidden`, `lastActivity`,
  `windowTotal`, `windowPrevious` and `allTime`. Sorting happens in
  `sortPosts` after the query: every project is returned (no paging; fine
  for dozens of projects).
- The window helpers moved to `features/admin/sql.ts` (shared with the
  overview). `adminHref`, `rangeParam`, `postsHref`, `POST_SORTS` and
  `parsePostSort` are in `constants.ts`; `RangeTabs` now takes an `href`
  function.
- Sorting is by plain links (`?sort=`), not nuqs: the page is rendered on the
  server, like the range tabs. Table headers sort from `xl` up; below that
  the rows are cards and sort pills do the same. (The sidebar leaves too
  little room for a table below `xl`.)
- **Phase 3:** switch `postHref` in `constants.ts` to the admin page; it still
  points at the public project page.
- Fixed on the way: the phone section pills (`AdminNav`) pushed the page
  wider than the screen once Posts made five of them (the hidden "waiting"
  label of the Inbox badge isn't clipped by a scroll container that isn't
  `relative`).
- Tests (`posts-queries.test.ts`): window split (current, previous, all
  time, hidden, anonymous shares), projects with no activity, sums equal the
  overview's totals, sort order.
- Checked with a temporary sample-data page in the real admin grid at 390,
  768 and 1280, light and dark. Your real `/admin/posts` needs a look.

- Add an `ADMIN_SECTIONS` entry and an `AdminNav` icon. Add
  `app/admin/posts/page.tsx` and a `loading.tsx` (follow the `add-page`
  skill's admin parts: no sitemap, `robots: noindex`).
- Query: `getPostsAnalytics(range)` in a new
  `features/admin/posts-queries.ts`, one SQL query.
  - Per project: reactions, comments (top level), replies and shares in the
    window, each with the previous window for a ▲/▼ change.
  - Also: all-time totals, hidden comment count, last activity time.
  - Use grouped subqueries joined to `projects`, like
    `getProjectsPage`. Never N+1.
- UI: a table on desktop and stacked cards below `md`.
  - Sort by any column: `?sort=` in the URL via nuqs, defaulting to the
    total in the window.
  - Range tabs shared with the overview (`RangeTabs`).
  - Each row links to `/admin/posts/[id]`.
- Empty state for "no activity in this range".

**Done when** sorting and ranges work, numbers match the overview for the
same range, it reads well at 390 and 1280 in light and dark, and `verify`
passes.

---

## Phase 3: Post detail (`/admin/posts/[id]`) ☑

**Model: Opus · thinking: medium** (several new charts; the SQL needs care)

Notes: done 2026-12-02.

- Query: `getPostAnalytics(projectId, range)` in `posts-queries.ts`, one
  `db.batch`. "Top engagers" is a `unionAll` of the window's reactions,
  comments, replies and signed-in shares, grouped per person (a reaction
  counts once; one from before the window doesn't count).
- `TrendChart` is generic: it takes `series` (`TrendSeries[]`) and an
  optional `initial` key. The overview builds its series from `METRICS`.
  `lastLocalDays` and `toSeries` moved to `sql.ts`.
- Rows on `/admin/posts` now open `/admin/posts/[id]` (`postHref`), keeping
  the range.
- "Edit post" reuses `ProjectFormDialog`, which gained optional `trigger`
  and `onSaved` props; the page refreshes after a save.
- No categorical colours anywhere (one series at a time; single-hue bars),
  so there was no palette to validate.
- A post with nothing in the window shows an empty state instead of a flat
  chart. Engager names link to `/admin/users?q=<name>`.
- Tests: totals, daily series summing to the totals, type and channel
  breakdowns (signed-in vs anonymous), engagers, unknown id → null.
- Checked with a temporary sample-data page at 390, 768 and 1280, light and
  dark, including the quiet (no activity) state and opening the editor.

- `app/admin/posts/[id]/page.tsx`: validate the id (`z.uuid()`), call
  `assertOwner()`, `notFound()` for an unknown project.
- Query: `getPostAnalytics(projectId, range)`:
  - header totals (window and all time) for reactions, comments, replies,
    shares;
  - daily series of the same four (a zero-filled day list, as in the
    overview);
  - reactions by type (window and all time);
  - shares by channel, with anonymous and signed-in split;
  - **top engagers:** the 10 people with the most reactions + comments +
    replies + shares on this post in the window, with a breakdown per
    person.
- UI:
  - Header: thumbnail, title, links to the public page and to edit the
    project.
  - Stat tiles, then `TrendChart` over the four series.
  - "Reactions by type" and "Shares by channel" bar cards (Decision 4).
  - "Top engagers" list: avatar, name, and the breakdown as small counts.
  - Range tabs.
- If `TrendChart` needs changes to take other metric keys, make it generic
  (series passed in) rather than copying it.

**Done when** a post with activity shows every card correctly, a post with
none shows empty states (not zero-height charts), charts work with the
keyboard, and it's checked at 390 and 1280 in light and dark.

---

## Phase 4: Hidden comments moderation ☑

**Model: Sonnet · thinking: medium**

Notes: done 2026-12-02.

- It's a second tab on `/admin/posts` (`?view=hidden`, `PostsViewTabs`)
  rather than a card, with the count on the tab. `getHiddenComments` (in
  `posts-queries.ts`) pages by hidden time, newest hidden first, with the
  total on the first batch; later batches come from
  `/api/admin/hidden-comments` through `useMorePages`.
- Each row: author, project, "replied on" or "commented on", when it was
  hidden, the text (4 lines) or "Has an image / a GIF", **Unhide**
  (`setCommentHidden`, then refreshes the admin page and the project
  caches) and Delete (the existing `CommentDeleteButton`).
- The Posts item in the admin nav now carries the hidden count
  (`getAdminBadges`). Its screen-reader text still says "waiting".
- `/admin/users` comments get a "Hidden" tag (`AdminComment.hidden`).
- Tests (`hidden-comments.test.ts`): only hidden rows, order, paging at batch
  size 1 with tied times, count and badge follow unhide, the users-list flag.
- Checked with a temporary sample-data page at 390, 768 and 1280, light and
  dark, including the empty state. Clicking Unhide and Delete on real data
  needs your manual check (signed in as the owner).

- On `/admin/posts`, add a **"Hidden comments"** card or tab listing every
  hidden comment, newest first, paged with `useMorePages`.
  - Each row: author, project, text, when it was hidden, and Unhide and
    Delete buttons.
  - Reuse `setCommentHidden` and `deleteComment`, and `useRefreshAdmin()`
    after each.
- Show the hidden count as a badge on the Posts nav item (`getAdminBadges`).
- `/admin/users` comment list: show a "Hidden" tag on hidden comments.

**Done when** unhide and delete work from the list, the badge follows, and
`verify` passes.

---

## Phase 5: Verification and docs ☐

**Model: Sonnet · thinking: low**

- Run `verify`, including first-load JS for `/admin` and `/admin/posts`
  (admin chunks must not reach public pages; check `/` is unchanged).
- Run `visual-check` on `/admin`, `/admin/posts` and one `/admin/posts/[id]`.
  These need a signed-in owner session, so if headless Chrome can't sign in,
  hand the owner a checklist instead.
- README: mention post analytics under "Owner dashboard".
- Move this plan's open items to `project-posts-backlog.md` and delete this
  file, as was done for the redesign.
