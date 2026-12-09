# Experience page dashboard

Backlog task 6 (`docs/plans/project-posts-backlog.md`). Today `/experiences` is
a timeline list next to a `ProfileCard` / `ProfessionalActivities` / `Footer`
sidebar. Turning it into a full-width career dashboard gives visitors an
immediate snapshot—years of experience, roles, companies, skills used, and a
career timeline chart—followed by redesigned experience cards.

## Goal

- **KPI strip at the top:** years of experience (merged intervals so concurrent
  roles aren't double-counted), total roles, unique companies, and skills used.
- **Two charts:**
  1. **Career timeline** (pure SVG horizontal timeline chart showing each role's
     span from earliest start to present, keyboard-navigable with tooltip and
     `sr-only` `<table>` fallback).
  2. **Skills & tenure breakdown** (reusing `BarList` from
     `components/shared/BarList.tsx`, toggling between most-used skills across
     roles and tenure by role).
- **Redesigned entries:** clean LinkedIn-style experience cards with company
  label, duration badge, `"Current"` pill, skill pills, expandable description,
  and preserved `#experience-<id>` anchor targets for global search links.
- **Cleaner page shell:** drop the `ProfileCard`, `ProfessionalActivities`, and
  `Footer` `<aside>` so the dashboard uses the full `max-w-7xl` width while
  keeping Cache Components static prerendering intact (`"use cache"` for
  cached date calculations, `<Suspense>` for URL filters).

## Existing pieces to reuse

- `components/shared/BarList.tsx` (`BarList`, `fmt`) — horizontal bar lists.
- `features/projects/components/ProjectsTimelineChart.tsx` — reference pattern
  for pure SVG charts (`ResizeObserver`, semantic tokens, keyboard crosshair,
  `sr-only` data table).
- `components/forms/TagInput.tsx` — tag input for optional per-role skills.
- `features/profile/components/dialogs/SingleExperienceEditorDialog.tsx` and
  `ExperienceFields.tsx` — existing owner add/edit experience flow.
- `features/profile/queries.ts` (`getPersonalInfo`, `PERSONAL_INFO_TAG`).

## Phases

### Phase 1: Dashboard data layer, optional fields & tests [DONE]

Build the aggregation logic, tests, and cached server query first, and add
backward-compatible optional fields to the `jsonb` experience shape (no SQL
migration required).

- **Optional `jsonb` fields (`db/schema.ts`, `features/profile/schemas.ts`,
  `features/profile/components/dialogs/ExperienceFields.tsx`):**
  - Add optional `company?: string` and `skills?: string[]` to
    `ExperiencesType` and `experienceSchema`.
  - Add optional Company input and Skills `TagInput` to `ExperienceFields.tsx`.
    Existing rows without these fields stay valid and fall back cleanly.
- **Pure helpers (`features/profile/lib/experience-dashboard.ts`):**
  - `buildExperienceDashboard(experiences, skillsCatalog, now)`:
    - Computes merged date intervals across all entries for accurate total
      **years of experience** (formatted e.g. `"2.5 yrs"` or `"8 mos"`).
    - Counts total roles and active (`dateTo === ""` or future) roles.
    - Extracts company names from `exp.company` or common title separators
      (`" at "`, `" @ "`, `" · "`, `" — "`, `" - "`) for unique company count.
    - Collects skills used per role from `exp.skills` plus case-insensitive
      keyword matches against `personalInfo.skills` items in `title` and
      `description`.
    - Builds sorted timeline spans (`startDate`, `endDate`, `months`,
      `isCurrent`) and top-skills / role-tenure breakdowns.
- **Unit tests (`features/profile/lib/experience-dashboard.test.ts`):**
  - Cover empty list, overlapping/concurrent date ranges (merged without
    double-counting), ongoing roles (`dateTo === ""`), company fallback parsing,
    skill matching, and chronological ordering.
- **Cached server query (`features/profile/queries.ts`):**
  - Add `getExperienceDashboardData()` with `"use cache"`,
    `cacheTag(PERSONAL_INFO_TAG)`, and `cacheLife("hours")` so `new Date()` is
    evaluated inside the cache boundary and `/experiences` stays statically
    prerendered.

**Verification:** `npm run typecheck`, `npm run lint`, `npm run format:check`,
`node scripts/vitest.mjs run features/profile/lib/experience-dashboard.test.ts`.

---

### Phase 2: KPI strip, career timeline SVG chart & breakdown [DONE]

Build the dashboard visual section using semantic Tailwind tokens and zero new
dependencies.

- **KPI row (`features/profile/components/experience/ExperienceKpiRow.tsx`):**
  - 4-tile responsive grid (`grid-cols-2 lg:grid-cols-4`): Years of experience,
    Roles, Companies, Skills used, matching `ProjectsKpiRow` styling.
- **Career timeline chart
  (`features/profile/components/experience/ExperienceTimelineChart.tsx`):**
  - Pure SVG horizontal span chart across career years using semantic tokens
    (`var(--primary)`, `stroke-border`, `fill-muted-foreground`), `ResizeObserver`,
    hover/keyboard Left/Right navigation, tooltip (role, company, period,
    duration), `aria-live` announcements, and `sr-only` `<table>` fallback.
- **Skills & tenure breakdown
  (`features/profile/components/experience/ExperienceBreakdown.tsx`):**
  - Reuses `BarList` with a segmented pill toggle (`Top skills` |
    `Role duration`) and optional click-to-filter callbacks.
- **Dashboard container
  (`features/profile/components/experience/ExperienceDashboard.tsx`):**
  - Composes `ExperienceKpiRow` + 2-column chart grid (`grid-cols-1
lg:grid-cols-2`).

**Verification:** `npm run typecheck`, `npm run lint`, `npm run format:check`.

---

### Phase 3: Redesigned experience entries, filters & page layout

Update the entries list and `/experiences` route to match the full-width
dashboard layout.

- **Redesigned entries (`features/profile/components/experience/ExperienceCard.tsx`
  & `ExperienceList.tsx`):**
  - Keep functions concise by extracting `ExperienceCard` from `ExperienceList`.
  - Add a clean filter header (`All` / `Current` toggle + search input synced via
    URL or local state inside `<Suspense>`, plus `Add experience` button for the
    owner).
  - Each card renders under `<section aria-labelledby>` (`<h2>`): company
    subtitle, role `<h3>`, date range + duration badge, `"Current"` pill,
    expandable description, skill pills (`translate="no"`), optional banner
    image, and owner edit/delete controls.
  - Preserve `id="experience-<id>"` + `scroll-mt-20` on every entry for search
    result deep links.
- **Page & skeleton (`app/(routes)/experiences/page.tsx`,
  `app/(routes)/experiences/loading.tsx`):**
  - Drop `<aside>` (`ProfileCard`, `ProfessionalActivities`, `Footer`) and render
    a visible `<h1>Experience</h1>` header, `ExperienceDashboard`, and
    `ExperienceList` inside `max-w-7xl`.
  - Update `loading.tsx` to mirror the header, 4 KPI tiles, 2 chart cards, and
    redesigned entry skeletons.

**Verification:** `npm run typecheck`, `npm run lint`, `npm run format:check`.

---

### Phase 4: Interactive polish, verification, visual check & backlog update

Wire chart interactions, run the full quality gate and visual checks, and align
the backlog.

- **Chart-to-list interaction:**
  - Clicking a skill in `ExperienceBreakdown` filters the entries list by that
    skill (`?q=<skill>`) and scrolls to `#experience-list`.
  - Clicking a role bar in `ExperienceTimelineChart` scrolls smoothly to
    `#experience-<id>` (respecting `prefers-reduced-motion`).
- **Quality gate & visual check:**
  - Run `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`,
    `npm run build` (confirm `/experiences` builds cleanly as `○` or `◐`), and
    `first-load-js.mjs`.
  - Inspect `/experiences` screenshots in light and dark mode (plus accent check)
    at 390px, 768px, and 1280px with zero horizontal overflow.
- **Backlog update:**
  - Update `docs/plans/project-posts-backlog.md` to record Task 6 under
    **Already built** and set Task 7 (Certificates page) as next.
