# Projects page dashboard

Backlog task 5 (`docs/plans/project-posts-backlog.md`). Today `/projects` is a
single-column list of project cards next to the same profile/certificates/footer
sidebar used on the home feed. Turning it into a portfolio dashboard gives
visitors an immediate overview of the body of work—totals, engagement, tech
distribution, and shipping cadence—followed by a responsive grid of redesigned
project cards.

## Goal

- **KPI strip at the top:** total projects, total reactions, total visible
  comments, total shares, and top technology (with project count).
- **Two charts:**
  1. **Projects over time** (pure SVG bar/area chart by year or period, matching
     `TrendChart.tsx`—semantic tokens, keyboard-navigable, screen-reader
     `<table>`, zero new charting libraries).
  2. **Projects by category & top stack** (reusing `BarList` from
     `components/shared/BarList.tsx`, showing category split and top
     technologies).
- **Redesigned project list:** responsive multi-column grid with cleaner cards
  (cover image, category pill, clamped description, inline tech pills, public
  engagement counts, and compact links).
- **Cleaner page shell:** drop the profile, latest certificates, and footer
  aside so the dashboard owns the full `max-w-7xl` width. Keep Cache Components
  static shell prerendering intact (`"use cache"` for shared stats, `<Suspense>`
  for URL-filtered list).

## Existing pieces to reuse

- `components/shared/BarList.tsx` (`BarList`, `fmt`) — horizontal bar charts.
- `features/admin/components/TrendChart.tsx` — reference pattern for pure SVG
  charts (semantic tokens, `ResizeObserver`, keyboard crosshair, `sr-only`
  data table).
- `features/projects/constants.ts` — `PROJECT_CATEGORIES`,
  `PROJECT_CATEGORY_LABELS` (zod-free for client imports).
- `features/projects/use-project-filters.ts` — `nuqs` URL state (`?q=` and
  `?category=`).
- `features/projects/components/admin-dialogs.tsx` — lazy `ProjectFormDialog`
  and `DeleteProject` inside `<AdminOnly>`.

## Phases

### Phase 1: Dashboard data layer & tests

Build the server queries and pure aggregation logic first so every number and
chart series is typed, cached, and unit-tested before touching UI.

- **Pure helpers (`features/projects/lib/dashboard.ts`):**
  - `buildProjectsDashboard(rows, totals)`: computes KPIs (projects count,
    reactions, visible comments, shares, top tech), timeline buckets (projects
    grouped by year/period), category breakdown (using `PROJECT_CATEGORIES`),
    and top technologies (normalized for casing/whitespace, preserving display
    label, capped to top 8).
- **Unit tests (`features/projects/lib/dashboard.test.ts`):**
  - Cover empty state, single project, tie-breaking for top tech, casing
    normalization, chronological ordering of timeline buckets, and category
    counts.
- **Cached stats query (`features/projects/queries.ts`):**
  - Add `getProjectsDashboardStats()` with `"use cache"`,
    `cacheTag(PROJECTS_TAG, LIKES_TAG, COMMENTS_TAG, SHARES_TAG)`, and
    `cacheLife("hours")`.
  - Count only visible comments (`isNull(Comments.hiddenAt)`) so hidden
    comments are never exposed publicly.
- **Public card engagement counts (`features/projects/queries.ts`,
  `features/projects/hooks.ts`):**
  - Extend `searchProjectsPage()` to include `reactionsCount`,
    `commentsCount` (visible only), and `sharesCount` per project.
  - Update `GridPage` / `ProjectGridItem` types in `features/projects/hooks.ts`
    (and `features/projects/types.ts` if shared).

**Verification:** `npm run typecheck`, `npm run lint`, `npm test`.

---

### Phase 2: KPI strip & dashboard charts

Create the visual dashboard panels using semantic Tailwind tokens and zero new
dependencies.

- **KPI row (`features/projects/components/ProjectsKpiRow.tsx`):**
  - Responsive 5-tile grid (`grid-cols-2 sm:grid-cols-3 lg:grid-cols-5`) using
    `rounded-lg bg-card p-4` tiles with Lucide icons in `bg-primary-soft
text-primary` badges: Projects, Reactions, Comments, Shares, Top tech.
- **Projects over time chart
  (`features/projects/components/ProjectsTimelineChart.tsx`):**
  - Pure SVG chart (bar or area chart following `TrendChart.tsx` conventions:
    `var(--primary)`, `stroke-border`, `fill-muted-foreground`, hover/keyboard
    focus tooltip, `sr-only` `<table>` fallback).
  - Handles edge cases gracefully (0 projects, 1 period).
- **Category & stack breakdown
  (`features/projects/components/ProjectsBreakdown.tsx`):**
  - Uses `BarList` (`components/shared/BarList.tsx`) with a clean toggle or
    side-by-side panels for **By category** and **Top technologies** (`translate="no"`
    on tech names).
- **Container (`features/projects/components/ProjectsDashboard.tsx`):**
  - Composes `ProjectsKpiRow` + the 2-column chart grid (`grid-cols-1 lg:grid-cols-2`).

**Verification:** `npm run typecheck`, `npm run lint`, `npm run format:check`.

---

### Phase 3: Redesigned project cards, grid & page layout

Replace the old single-column list + sidebar with the full-width dashboard and
redesigned project cards.

- **Redesigned card (`features/projects/components/ProjectGridCard.tsx`):**
  - LinkedIn-style card (`rounded-lg bg-card overflow-hidden flex flex-col`)
    with 16:9 cover image linked to `/projects/[id]`, category pill, and
    `<AdminOnly>` edit/delete buttons.
  - Proper heading level (`<h3>` under the page `<h1>` and section `<h2>`),
    2-line clamped description, inline tech stack pills (first 3–4 + `+N`
    popover, `translate="no"`), public engagement counts row (reactions,
    comments, shares when > 0), and clean action footer (GitHub, Live, Details).
  - Remove the redundant mobile `MoreHorizontalIcon` popover.
- **Responsive grid & filter bar (`features/projects/components/ProjectsList.tsx`,
  `ProjectSearchFilter.tsx`):**
  - Update `ProjectsList` to render cards in a responsive grid
    (`grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4`) with `<ListEnd>`.
  - Keep `ProjectSearchFilter` URL-synced (`?q=` and `?category=`); support a
    compact dashboard variant without the feed avatar if it reads cleaner
    without the sidebar (or keep it optional so the home feed is untouched).
- **Page & skeletons (`app/(routes)/projects/page.tsx`,
  `app/(routes)/projects/loading.tsx`,
  `features/projects/components/ProjectsGridSkeleton.tsx`):**
  - Drop the `<aside>` (`ProfileCard`, `CertificatesPreview`, `Footer`).
  - Add a visible `<h1>` dashboard header ("Projects" + concise subtitle +
    `<AdminOnly>` add-project button).
  - Render `<ProjectsDashboard stats={stats} />` in the static shell above
    `<Suspense fallback={<ProjectsGridSkeleton />}><ProjectsList /></Suspense>`.
  - Update `loading.tsx` and `ProjectsGridSkeleton.tsx` to mirror the KPI row,
    charts row, filter bar, and multi-column card grid.

**Verification:** `npm run typecheck`, `npm run lint`, `npm run format:check`,
`npm test`.

---

### Phase 4: Interactive polish, visual check & backlog update

Connect the charts to the project filters, verify the full page across
viewports and themes, and align the backlog.

- **Chart-to-filter interaction:**
  - Clicking a category bar in `ProjectsBreakdown` sets `?category=<key>` (or
    clears it if active) and scrolls smoothly to the project list.
  - Clicking a technology bar sets `?q=<tech>` so visitors can immediately
    explore projects built with that stack.
- **Quality gate & visual check:**
  - Run `npm run typecheck`, `npm run lint`, `npm run format:check`,
    `npm test`, and `npm run build` (confirm `/projects` stays `○` or `◐` with
    a real static shell, no prerender blockers).
  - Visually verify `/projects` in light and dark mode at 390px, 768px, and
    1280px (no horizontal overflow, good contrast, clean card alignment).
- **Backlog update:**
  - Update `docs/plans/project-posts-backlog.md` to record Task 5 under
    "Already built" and mark Task 6 (Experience page) as next.
