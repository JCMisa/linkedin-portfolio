# Task 10 — Profile Page: Featured Projects Implementation Plan

**Goal:** Replace **Latest Projects** on `/profile` with a LinkedIn-style **Featured** section backed by a `featured` column on `projects`, let the owner mark/unmark featured projects, and render featured cards inside the existing drag-scrollable, scrollbar-free `<Carousel>` component.

**Non-negotiables & constraints:**

- Schema changes follow `db-change`: edit `db/schema.ts` → `npm run db:generate` → inspect SQL in `db/migrations/` → **owner** runs `npm run db:migrate` before running queries/tests that read/write `projects.featured`.
- Reuse `components/ui/carousel.tsx` (`<Carousel>` / `<CarouselContent>` / `<CarouselItem>`) with `dragFree: true`, `cursor-grab active:cursor-grabbing`, no visible scrollbar, and existing edge fade mask (Task 12 later upgrades dynamic left/right fades across all scrollers).
- Keep owner-only controls (`FeaturedToggleButton`, `ProjectFormDialog`, `DeleteProject`) inside `<AdminOnly>` + `admin-dialogs.tsx` (`next/dynamic`) so visitor bundles stay lean.
- Nested cards inside a `bg-card` section keep an explicit `border border-border` per `ui-design.md`.

---

## Phase 1: Schema column, migration & type updates `[DONE]`

- [x] **Add `featured` column to `Projects`** ([`db/schema.ts`](file:///c:/dev/personal/linkedin-portfolio/db/schema.ts)):
  - Added `featured: boolean("featured").default(false).notNull()` on `Projects` so all existing rows cleanly default to `false`.
- [x] **Update shared ambient project interface** ([`types/global.d.ts`](file:///c:/dev/personal/linkedin-portfolio/types/global.d.ts)):
  - Added `featured?: boolean;` to `ProjectType`.
- [x] **Generate & review Drizzle migration:**
  - Ran `npm run db:generate` → generated [`0017_messy_toad_men.sql`](file:///c:/dev/personal/linkedin-portfolio/db/migrations/0017_messy_toad_men.sql) (`ALTER TABLE "projects" ADD COLUMN "featured" boolean DEFAULT false NOT NULL;`) with zero `DROP`s or data loss.
- [x] **Verify compile health & hand migration to owner:**
  - Passed `npm run format:check`, `npm run typecheck`, and `npm run lint`; paused for owner to run `npm run db:migrate` before Phase 2.

---

## Phase 2: Featured query, validation schemas & owner toggle controls `[DONE]`

- [x] **Update project validation schemas** ([`features/projects/schemas.ts`](file:///c:/dev/personal/linkedin-portfolio/features/projects/schemas.ts)):
  - Added `featured: z.boolean().default(false)` to `projectInputSchema` (inherited by `updateProjectSchema`) and added `setProjectFeaturedSchema`.
- [x] **Update project actions** ([`features/projects/actions/projects.ts`](file:///c:/dev/personal/linkedin-portfolio/features/projects/actions/projects.ts)):
  - Persisted `featured` in `toRow` / `addProject` / `updateProject` and added `setProjectFeatured` (`adminActionClient`) invalidating `PROJECTS_TAG` and `projectTag(projectId)`.
- [x] **Add cached featured projects read** ([`features/projects/queries.ts`](file:///c:/dev/personal/linkedin-portfolio/features/projects/queries.ts)):
  - Added `queryFeaturedProjects(limit = 10)` and cached `getFeaturedProjects(limit = 10)` (`"use cache"`, `cacheTag(PROJECTS_TAG)`, `cacheLife("hours")`) filtering `eq(Projects.featured, true)` ordered newest first.
- [x] **Wire owner UI controls:**
  - Added **Feature on profile** checkbox field in [`ProjectFormDialog.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/projects/components/ProjectFormDialog.tsx).
  - Created [`FeaturedToggleButton.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/projects/components/FeaturedToggleButton.tsx), exported dynamically from [`features/projects/components/admin-dialogs.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/projects/components/admin-dialogs.tsx), and wired it into `<AdminOnly>` actions on [`ProjectGridCard.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/projects/components/ProjectGridCard.tsx) and [`ProjectPostCard.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/projects/components/ProjectPostCard.tsx).
- [x] **Verify Phase 2:** `npm run format:check`, `npm run typecheck`, `npm run lint`.

---

## Phase 3: Replace Latest Projects with Featured carousel on `/profile` `[DONE]`

- [x] **Build `FeaturedProjects` section** ([`FeaturedProjects.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/profile/components/FeaturedProjects.tsx), removed `LatestProjects.tsx` & `getLatestProjects`):
  - Standardized section card (`rounded-lg bg-card p-4 sm:p-6`) visible on mobile and desktop with `"Featured"` heading + `"View all"` link → `/projects`.
  - When zero projects are featured, renders `<AdminOnly>` empty prompt (`EmptyState size="compact"`) so visitors don't see an empty block while owners get an immediate cue.
  - Reuses `<Carousel opts={{ align: "start", dragFree: true }}>` + `CarouselContent` (`no-scrollbar cursor-grab select-none active:cursor-grabbing`) and `<ProjectGridCard className="border border-border" />` with conditional right fade when `projects.length > 1`.
- [x] **Wire `/profile` & sync skeletons:**
  - Updated [`ProfileLeftInfo.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/profile/components/ProfileLeftInfo.tsx) to stream `<LiveFeaturedProjects />` (`getFeaturedProjects(10)`) inside `<Suspense fallback={<FeaturedProjectsSkeleton />}>`.
  - Replaced `LatestProjectsSkeleton` with `FeaturedProjectsSkeleton` in [`ProfileSkeletons.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/profile/components/ProfileSkeletons.tsx) and [`app/(routes)/profile/loading.tsx`](<file:///c:/dev/personal/linkedin-portfolio/app/(routes)/profile/loading.tsx>).
- [x] **Verify Phase 3:** `npm run format:check`, `npm run typecheck`, `npm run lint`.

---

## Phase 4: Integration tests, full verification, visual check & backlog update `[DONE]`

- [x] **Add Vitest DB tests** ([`features/projects/queries.test.ts`](file:///c:/dev/personal/linkedin-portfolio/features/projects/queries.test.ts)):
  - Inside rolled-back transactions, tested `queryFeaturedProjects` returns only rows with `featured = true` newest-first, ignores unfeatured rows, and obeys `limit`.
- [x] **Run full verify gate:** `npm run format:check`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and first-load JS check (`/profile`, `/projects`, `/`).
- [x] **Visual & interaction check:** Screenshot `/profile` (390px light/dark, 768px light, 1280px light/dark/green accent) and `/projects`; verified zero horizontal document overflow (`documentWidth === viewport`).
- [x] **Update backlog:** Marked Task 10 `[DONE]` in this file and moved **Featured projects** to **Already built** in [`docs/plans/project-posts-backlog.md`](file:///c:/dev/personal/linkedin-portfolio/docs/plans/project-posts-backlog.md).
