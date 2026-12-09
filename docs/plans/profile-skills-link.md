# Task 11 — Profile Page: Skills Link Implementation Plan

**Goal:** Clicking **Skills** in the navbar (desktop or mobile sheet), footer, or search palette scrolls smoothly to `/profile`'s `#skills` section — both from `/profile` and when arriving from another page — landing cleanly below the fixed header and jumping without animating when `prefers-reduced-motion: reduce` is active.

**Non-negotiables & constraints:**

- No render-time `usePathname()` / `useSearchParams()` outside `<Suspense>` (Cache Components static shell safety per `routes-seo.md`).
- Reuse `scroll-mt-18` (72px) on `<section id="skills">` so `#skills` clears the fixed `h-13.25` navbar.
- Respect `window.matchMedia("(prefers-reduced-motion: reduce)").matches` (`"auto"` when reduced motion is enabled, `"smooth"` otherwise).

---

## Phase 1: Scroll helper, `#skills` target behavior & link wiring `[DONE]`

- [x] **Create scroll-to-hash utility** ([`lib/scroll-to-hash.ts`](file:///c:/dev/personal/linkedin-portfolio/lib/scroll-to-hash.ts)) & wrapper ([`HashLink.tsx`](file:///c:/dev/personal/linkedin-portfolio/components/shared/HashLink.tsx)):
  - Implemented `prefersReducedMotion()`, `getScrollBehavior()` (`"auto"` vs `"smooth"`), `scrollToElementById(id)`, `parseSamePageHash(href)`, and `handleSamePageHashClick(event, href, { delayMs })` without render-time `usePathname()`.
- [x] **Handle cross-page arrival & direct load in `SkillsContent`** ([`SkillsContent.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/profile/components/SkillsContent.tsx)):
  - Added `scroll-mt-18` (72px) on `<section id="skills">` to clear the fixed `h-13.25` navbar.
  - Added mount + `hashchange` effect scrolling to `#skills` across `requestAnimationFrame` with layout-settle realignment for above-the-fold `<Suspense>` boundaries.
- [x] **Wire `#skills` navigation links across site chrome:**
  - Updated [`Navbar.tsx`](file:///c:/dev/personal/linkedin-portfolio/components/layout/Navbar.tsx) desktop & mobile links (`<SheetClose asChild>` + 220ms post-close delay), [`Footer.tsx`](file:///c:/dev/personal/linkedin-portfolio/components/layout/Footer.tsx), and [`SearchPalette.tsx`](file:///c:/dev/personal/linkedin-portfolio/components/layout/SearchPalette.tsx).
- [x] **Verify Phase 1:** `npm run format:check`, `npm run typecheck`, `npm run lint`.

---

## Phase 2: Unit tests, full verification, Chrome scroll check & backlog update `[DONE]`

- [x] **Add Vitest unit tests** ([`lib/scroll-to-hash.test.ts`](file:///c:/dev/personal/linkedin-portfolio/lib/scroll-to-hash.test.ts)):
  - Tested `parseSamePageHash`, `getScrollBehavior` under reduced-motion vs normal media queries, and `scrollToElementById`.
- [x] **Run full verify gate:** `npm run format:check`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and first-load JS check.
- [x] **Headless Chrome interactive verification:**
  - Verified desktop & mobile same-page clicks on **Skills**, cross-page arrival from `/` → `/profile#skills`, reduced-motion instant jump, clean offset below `<header>` (`rect.top >= 53`), and zero horizontal overflow at `390px`, `768px`, and `1280px`.
- [x] **Update backlog:** Marked Task 11 `[DONE]` in this file and moved **Skills link** to **Already built** in [`docs/plans/project-posts-backlog.md`](file:///c:/dev/personal/linkedin-portfolio/docs/plans/project-posts-backlog.md).
