# Project page redesign: implementation plan

Status: **in progress**, Phases 1–4 done (plan written 2026-12-03). Tick each phase and add a
"Notes" line as it lands, so a fresh session can pick up from here.

Goal: `/projects/[id]` looks like a LinkedIn single-post page. It shows the
same post as the feed card, with its comments open. Around it are an author
card, the project's links and details, a public engagement summary built
from the stats the admin analytics already count, and more projects.

How to start a phase in a new session: _"Read
docs/plans/project-page-redesign.md and do Phase N."_

---

## Where things stand today

- **Page:** `app/(routes)/projects/[id]/page.tsx`. It has a "Back to feed"
  link and a 2/3 + 1/3 grid. The left side holds a cover image card (title
  `h1`, month/year, category, full description, `ProjectEngagementBar`) and
  a separate "Discussion" card with `CommentsSection`. The right side holds
  "Project links" (Live demo / Source code buttons), "Tech stack" chips and
  "Reactions (N)", which lists the newest 5 reactors with `LikerRow` and
  links to `ReactionsDialog`.
- **It doesn't match the feed card.** There's no author header, no
  hashtags, no link preview card and no owner Edit/Delete. The
  description isn't styled as a caption.
- **Prerendered:** `generateStaticParams` covers every project. The reads
  are cached (`getProjectById`, `getProjectLikesPreview`,
  `getPublicProjectEngagement`, `getProjectComments`, `getPersonalInfo`).
  The viewer's own reaction comes in on the client through
  `useProjectEngagement` / `useProjectPageReaction`.
- **Feed card:** `ProjectPostCard.tsx` is one client component that takes an
  `OptimizedProject` (with `activity`, `commentsCount`, `sharesCount`,
  reaction summary). The project page gets the same numbers in a different
  shape (`ProjectEngagement`).
- **Admin stats already built:** `features/admin/posts-queries.ts` counts
  reactions by type, comments, replies and shares (and shares by channel)
  per post. `BarList` / `Panel` live in `features/admin/components/OverviewCards.tsx`.
  All of it is owner-only and uncached, so none of it can be imported
  into a public page as is.
- **Skeleton:** `[id]/loading.tsx` copies today's layout. `not-found.tsx`
  exists.
- **No JSON-LD** on project pages (only `personJsonLd` on `/` and
  `/profile`).

---

## Decisions (change them before starting if you disagree)

1. **The post is the feed card, opened.** It uses the same order as the
   feed (`.claude/rules/ui-design.md`): author, caption, hashtags,
   edge-to-edge image, link preview, stats, actions, then comments,
   **open by default** and inside the same card. The separate "Discussion"
   card goes. There's no activity line on this page.
2. **Share the card's parts; don't fork them.** Pull the author header,
   caption, hashtags and media + link preview out of `ProjectPostCard` into
   small components that both the feed and the project page use. The feed
   card must look exactly the same afterwards.
3. **Caption:** the full description on this page (no `ClampedText`). The
   title is the page's only `h1`, styled like the card's title.
4. **Three columns from `lg`, like the home page.** The left rail is the
   author card (reuse `ProfileSection` or a slimmer version of it). The
   centre is the post, `max-w-160` like the feed. The right rail has
   "About this project", "Engagement", "More projects" and the footer.
5. **Below `lg`:** the post comes first, then "About this project" and
   "Engagement" under it. The comment thread pages with "See N more"
   buttons, not infinite scroll, so content below it stays reachable. The
   author card and "More projects" are desktop only, as on the home page.
6. **"About this project"** holds Live demo / Source code buttons, the
   category, the posted date and the tech-stack chips. It replaces today's
   two right-hand cards.
7. **"Engagement" (the "same stats"):** public, cached totals for
   reactions by type (a bar per type with the emoji as its label, one hue,
   same look as the admin `BarList`), comments, replies and shares, plus the
   newest reactors with "See all" (`ReactionsDialog`). It replaces the
   "Reactions (N)" card.
   - **Not shown publicly:** shares by channel, trends over time, top
     engagers, hidden-comment counts. Those stay in `/admin`.
   - Hidden comments are **not** counted in the public numbers. This
     matches what visitors can see.
   - Move `BarList` to `components/shared/` (or `features/projects`) so
     admin and public both import it, rather than copying it.
8. **"More projects":** up to 4 other projects, newest first. Each shows a
   thumbnail, title and reaction + comment counts, with a link to "See all
   projects". It's one cached query tagged `PROJECTS_TAG`.
9. **Owner controls:** Edit and Delete (`AdminOnly`, lazy `admin-dialogs`)
   go in the post header, as on the feed card without an activity line.
   Deleting from this page sends the owner to `/`.
10. **No new tables or columns.** Impressions stay a separate backlog task.
11. **Back link:** drop "Back to feed". The navbar and the browser cover it,
    as on LinkedIn.

---

## Phase 1: Shared post parts ☑

**Model: Sonnet · thinking: medium**

Notes: done 2026-12-03.

- New in `features/projects/components/`: `PostAuthor` (`personalInfo`,
  `createdAt`, `actions` slot for the owner buttons and `PostMenu`),
  `PostCaption` (title, description and hashtags; `clamp`, `headingLevel`,
  optional `href` for the title) and `PostMedia` (image and link preview;
  optional `href` for the image, `isFirst`). On the project page, leave
  `href` out so the post doesn't link to itself.
- `PostMedia` cancels the card's `px-3` with `-mx-3`, so use it inside a
  card with that padding.
- Home feed compared pixel by pixel before and after: 390 dark identical;
  1280 light and dark differ only inside the live news widget; 390 light
  matches the 390 dark height (its "before" shot was 42px taller, likely an
  image still loading). First-load JS: `/` 328 → 329 KB, `/projects` 321 KB.

- Split `ProjectPostCard` into reusable pieces (e.g. `PostAuthor`,
  `PostCaption`, `PostMedia`) in `features/projects/components/`. Keep the
  `useNow` time-ago, the `AdminOnly` slot and the `isFirst` image priority.
- `PostCaption` takes `clamp` (feed) or full text (page), and a heading
  level (`h2` in the feed, `h1` on the page).
- The feed card is rebuilt from the pieces with no visual change. Check the
  home feed at 390 and 1280, light and dark, against the current version.

**Done when** the feed looks the same, there's no new client JS on `/`
beyond noise (check first-load size), and `verify` passes.

---

## Phase 2: The post on the project page ☑

**Model: Sonnet · thinking: medium**

Notes: done 2026-12-03.

- The centre column is one `<article>`: `PostAuthor`, `PostCaption` (full,
  `h1`), `PostMedia`, `ProjectEngagementBar`, then
  `<section id="discussion">` (`sr-only` "Comments" heading) with
  `CommentsSection`.
- `DeleteProject` takes `redirectTo`; `PostMenu` takes `onProjectPage`
  (hides "Open project"); `PostAuthor` accepts a null profile.
- The old right column and back link are still there. The month/year and
  category aren't shown until "About this project" arrives in Phase 4.
- `[id]/loading.tsx`: only the centre column was redrawn; Phase 4 redoes
  the rest.
- Checked signed out: no overflow at 390, 768, 1280; "5 comments" scrolls to
  the thread; Like asks to sign in; Share and the ⋯ menu open.
- **Owner still to check:** Edit and Delete in the header. Delete should land
  on `/`; watch for a flash of "not found" on the way.

- Rebuild the centre column from the Phase 1 pieces plus the existing
  `ProjectEngagementBar` (stats + React · Comment · Share). Put
  `CommentsSection` directly under it in the same `<article>`, open, with
  `id="discussion"` kept so "N comments" still scrolls and focuses.
- Owner Edit/Delete in the header. After a delete, redirect to `/` (check
  what `DeleteProject` does today and add an `onDeleted` or `redirectTo`
  prop if needed).
- Keep the static shell: no session read at the top, no `new Date()` in
  render (today's `toLocaleDateString` on `createdAt` is fine; "time ago"
  uses `useNow`).
- Temporarily keep the old right column so the page still works between
  phases.

**Done when** the page shows the post like the feed card with comments open,
reacting / commenting / sharing works signed out (sign-in prompts) and the
owner sees Edit/Delete, and `verify` passes.

---

## Phase 3: Public engagement stats ☑

**Model: Sonnet · thinking: medium** (Opus if the query shape gets awkward)

Notes: done 2026-12-03.

- `getPostStats` (uncached, tested) and `getPublicPostStats` (cached) in
  `features/projects/queries.ts`. A visible reply under a hidden comment
  still counts, as visitors can read it.
- `EngagementCard` replaced the "Reactions (N)" card in the right column:
  comment, reply and share totals, reaction bars, newest 5 reactors and
  "View all". With nothing at all it shows only the empty state.
- `BarList` and `fmt` moved to `components/shared/BarList.tsx`. The bar's
  label row is now `items-center`, which also lines up the emoji rows in
  admin's "Reactions by type".
- Compared with raw database counts for every project: no mismatches.
- Checked the card at 390 (light, and dark with the green accent), 1024 and
  1280, and the empty state at 390.
- **Owner still to check:** admin overview and a post's page look as before.

- Add a cached query to `features/projects/queries.ts`, e.g.
  `getPublicPostStats(projectId)`. It returns reactions by type (reuse
  `getReactionCounts`), visible comments, visible replies and shares, tagged
  `LIKES_TAG`, `COMMENTS_TAG`, `SHARES_TAG` and `projectTag(id)`. Add a
  database test next to it (`withRollback`, own fixtures) that checks hidden
  comments are left out.
- Move `BarList` (and `fmt` if needed) out of `features/admin` so both sides
  share it. Admin pages must look unchanged.
- Build the "Engagement" card: the reaction bars, the three totals and the
  newest reactors + `ReactionsDialog`. When a post has no engagement yet,
  show a compact `EmptyState` ("Be the first to react").
- The numbers come from the cached read. After the viewer reacts, the card
  can lag until the tag refreshes. That's acceptable; the stats row in the
  post stays live. Note it in the code if so.
- Read the `dataviz` skill before writing the bars. Colours are semantic
  tokens only.

**Done when** the card's numbers match the admin post page for the same
project (minus hidden comments), the test passes, and `verify` passes.

---

## Phase 4: Rails, layout and More projects ☑

**Model: Sonnet · thinking: medium**

Notes: done 2026-12-03.

- Left rail: `ProfileCard` alone (the slimmer option), sticky. Right rail:
  new `AboutProject`, then `EngagementCard`, then a sticky desktop-only
  block with `MoreProjects` and `Footer`.
- `getOtherProjects` (uncached, tested) and `getMoreProjects` (cached). It
  is tagged `LIKES_TAG` and `COMMENTS_TAG` as well as `PROJECTS_TAG`, or
  its counts would go stale.
- The back link, "Project links" and "Tech stack" cards are gone, and so is
  the page's own `bg-secondary/30` (it uses the site background now).
- Checked at 390, 768, 1280 and 1600 in light and dark, plus 1024: no
  overflow, one `h1`, headings in order, rails stay put on scroll.
  `loading.tsx` viewed through a temporary page (since removed);
  `not-found.tsx` still fits unchanged.
- First-load JS on the project page stayed at 328 KB.

- Three-column layout from `lg` (Decision 4), with the right rail sticky
  like the home page's. Below `lg`, use the order in Decision 5.
- Left rail: author card. Right rail: "About this project", "Engagement",
  "More projects" and `Footer`.
- `getMoreProjects(excludeId, limit)`: cached, `PROJECTS_TAG`, with
  thumbnails through `next/image` and real `sizes`.
- Remove the old cards and the back link.
- Rewrite `[id]/loading.tsx` to match the new layout, and check
  `not-found.tsx` still fits.

**Done when** the page matches the decisions at 390, 768, 1280 and 1600 in
light and dark (`visual-check`), with no horizontal scroll, one `h1` and
headings in order.

---

## Phase 5: SEO and wrap-up ☐

**Model: Sonnet · thinking: low**

- Add JSON-LD for the post (`SocialMediaPosting` or `CreativeWork`: headline,
  image, author → `personJsonLd`, `datePublished`, interaction counts from
  the cached stats) via a helper in `lib/seo.ts`. Check it with a JSON-LD
  validator.
- Confirm `generateMetadata` and the share image still work. They should,
  because nothing there changes.
- Check accent colours (try two non-blue accents) and keyboard focus through
  the post, the reactions picker, the comments and the rails.
- Update `.claude/rules/ui-design.md` ("Posts, reactions and comments") with
  the shared post parts, and update `docs/plans/project-posts-backlog.md`:
  move this task to "Already built", then archive this plan as the earlier
  ones were.

**Done when** `verify` passes, the visual checks are done, and the owner has
a list of signed-in checks to try (react, comment, share, Edit/Delete from
the page).
