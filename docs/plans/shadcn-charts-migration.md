# Shadcn charts migration

Upgrade all dashboard and analytics charts across the app from hand-rolled
SVGs to shadcn Charts (`components/ui/chart.tsx` + `recharts`), keeping dynamic
theme accents, responsive sizing, dark mode contrast, and low first-load JS
via `next/dynamic`.

## Compatibility check

- `recharts@3.11.3` declares `react: "^16.8.0 || ^17.0.0 || ^18.0.0 || ^19.0.0"`,
  matching this repo's React `19.3.1` without `--force` or
  `--legacy-peer-deps`.
- Compact inline progress lists (`components/shared/BarList.tsx` used inside
  `OverviewCards.tsx` and `PostDetail.tsx` for star ratings, links, and
  multi-line hints) stay as `BarList`; all standalone chart panels become
  shadcn Charts.

## Phases

### Phase 1: Install Recharts, scaffold `chart.tsx` & upgrade admin `TrendChart` [DONE]

- Install `recharts` (plus `react-is` if needed by npm peers) cleanly without
  `--force` or `--legacy-peer-deps`.
- Add `components/ui/chart.tsx` following shadcn's `new-york` style adapted to
  TypeScript 6 strict mode and semantic CSS tokens (`app/globals.css`).
- Upgrade `features/admin/components/TrendChart.tsx` to shadcn `AreaChart`
  (`ChartContainer`, `ChartTooltip`, `ChartTooltipContent`, `Area`,
  `CartesianGrid`, `XAxis`, `YAxis`), preserving metric switcher buttons and
  the `sr-only` data table.

**Verification:** `npm run format:check`, `npm run typecheck`, `npm run lint`.

---

### Phase 2: Upgrade Projects dashboard charts & lazy-load [DONE]

- Upgrade `features/projects/components/ProjectsTimelineChart.tsx` to a
  responsive shadcn `BarChart` (`ChartContainer`, `ChartTooltip`).
- Upgrade `features/projects/components/ProjectsBreakdown.tsx` to a responsive
  shadcn horizontal `BarChart` (`layout="vertical"`) with click-to-filter bars
  for top technologies and categories.
- Lazy-load the chart components via `next/dynamic` inside
  `features/projects/components/ProjectsDashboard.tsx` (with matched loading
  placeholders) so public `/projects` first-load JS stays lean.

**Verification:** `npm run format:check`, `npm run typecheck`, `npm run lint`,
`npm run build`, bundle check (`first-load-js.mjs`), and visual check on
`/projects` (390px, 768px, 1280px, light & dark + accent).

---

### Phase 3: Upgrade Experience dashboard charts & lazy-load [DONE]

- Upgrade `features/profile/components/experience/ExperienceTimelineChart.tsx`
  to a responsive shadcn horizontal `BarChart` (`layout="vertical"` with
  start-to-end duration range/offset bars, formatted year/month ticks, and
  `ChartTooltip`).
- Upgrade `features/profile/components/experience/ExperienceBreakdown.tsx` to
  a responsive shadcn horizontal `BarChart` (`layout="vertical"`) for top skills
  and role durations.
- Lazy-load the chart components via `next/dynamic` inside
  `features/profile/components/experience/ExperienceDashboard.tsx`.
- Update `docs/plans/experience-dashboard.md` notes and proceed to Phase 3 & 4
  of the Experience dashboard.

**Verification:** `npm run format:check`, `npm run typecheck`, `npm run lint`.
