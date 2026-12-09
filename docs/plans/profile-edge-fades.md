# Task 12 — Profile Page: Edge Fades on Horizontal Scrollers Implementation Plan

**Goal:** Show left and right edge fades on horizontal scrollers (`Top Voices` and `Featured` on `/profile`, plus any scroller using `<Carousel edgeFade>`) only while more content can be scrolled in that direction.

**Non-negotiables & constraints:**

- Reuse `components/ui/carousel.tsx` and keep edge fades on the fixed `<Carousel>` frame rather than the moving track.
- Subscribe cleanly to Embla `"scroll"`, `"select"`, and `"reInit"` events (with full cleanup) so `dragFree: true` carousels update edge fades in real time during drag, swipe, momentum scroll, and resize.
- Static Tailwind CSS mask classes only (all 4 directions statically discoverable by Tailwind v4).

---

## Phase 1: Dynamic edge-fade support in `Carousel` & apply to `Top Voices` + `Featured` `[DONE]`

- [x] **Create pure edge-fade helper & unit tests** ([`lib/edge-fade.ts`](file:///c:/dev/personal/linkedin-portfolio/lib/edge-fade.ts), [`lib/edge-fade.test.ts`](file:///c:/dev/personal/linkedin-portfolio/lib/edge-fade.test.ts)):
  - Exported `EdgeFadeDirection` (`"none" | "left" | "right" | "both"`), `getEdgeFadeDirection(canScrollPrev, canScrollNext)`, and `EDGE_FADE_CLASS` mapping each direction to static Tailwind `mask-[linear-gradient(...)]` utilities.
- [x] **Upgrade `Carousel`** ([`components/ui/carousel.tsx`](file:///c:/dev/personal/linkedin-portfolio/components/ui/carousel.tsx)):
  - Added `edgeFade?: boolean` prop on `Carousel`.
  - Subscribed `onSelect` to Embla `"reInit"`, `"select"`, and `"scroll"` (cleaning up all three listeners on unmount/rebind) so `canScrollPrev` and `canScrollNext` update live during free drags and resizes.
  - Applied `EDGE_FADE_CLASS[getEdgeFadeDirection(canScrollPrev, canScrollNext)]` on `<Carousel>` when `edgeFade` is `true`.
- [x] **Update `/profile` carousels** ([`ProfileTestimonials.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/profile/components/ProfileTestimonials.tsx), [`FeaturedProjects.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/profile/components/FeaturedProjects.tsx)):
  - Passed `edgeFade` to `<Carousel>` and removed the hardcoded right-only `mask-[linear-gradient(to_right,black_85%,transparent)]` class.
- [x] **Verify Phase 1:** `npm run format:check`, `npm run typecheck`, `npm run lint`, and `npm test -- lib/edge-fade.test.ts`.

---

## Phase 2: Full verification, interactive Chrome fade check & backlog update

- [ ] **Run full verify gate:** `npm run format:check`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and first-load JS check.
- [ ] **Headless Chrome interactive verification:**
  - Verify `Top Voices` on `/profile` starts with a right fade only (`mask-image` fades right edge), shows both left and right fades mid-scroll, and shows left fade only at scroll end.
  - Verify zero horizontal document overflow (`documentWidth === viewport`) across `390px`, `768px`, and `1280px` in light and dark modes.
- [ ] **Update backlog:** Mark Task 12 `[DONE]` in this file and move **Profile page edge fades** to **Already built** in [`docs/plans/project-posts-backlog.md`](file:///c:/dev/personal/linkedin-portfolio/docs/plans/project-posts-backlog.md), marking the **Profile page** milestone complete.
