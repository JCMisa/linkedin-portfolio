# Task 9 — Profile Page: Sections Implementation Plan

**Goal:** Tidy the Engagements, About, Services, and Skills cards on `/profile` to match LinkedIn's card spacing, typography, semantic tokens, and accessibility rules, and upgrade **About** to safely edited, stored, sanitized rich text with `"…see more"` / `"Show less"` collapsing.

**Non-negotiables & constraints:**

- Zero Tiptap/editor JS in public visitor bundles (`EditAboutMessageDialog` stays code-split behind `admin-dialogs.tsx` `next/dynamic` + `<AdminOnly>`).
- Rich text is sanitized on **both** mutation save (`updateAboutMessage` via `adminActionClient`) and render (`ProfileAboutMessage`) using a pure-TS allowlist sanitizer (`no jsdom` / `no raw unescaped HTML`).
- Backwards-compatible with plain-text `personalInfo.about` rows currently in Neon Postgres (plain-text paragraphs automatically normalize into `<p>` blocks).
- Installing `@tiptap/*` packages in Phase 2 requires owner confirmation first and never uses `--force` / `--legacy-peer-deps`.

---

## Phase 1: Rich-text sanitizer, schema & server-side validation `[DONE]`

- [x] **Create pure-TS rich-text sanitizer & plain-text helper** ([`features/profile/lib/sanitize-about.ts`](file:///c:/dev/personal/linkedin-portfolio/features/profile/lib/sanitize-about.ts)):
  - Allow only safe formatting tags (`p`, `br`, `strong`, `b`, `em`, `i`, `u`, `ul`, `ol`, `li`, `a`).
  - Strip `<script>`, `<style>`, `<iframe>`, `<svg>`, `<object>`, HTML comments, `on*` attributes, inline `style`, and non-allowlisted protocols (`javascript:`, `data:`, `vbscript:`).
  - Restrict `<a href>` to `https://`, `http://`, or `mailto:` and enforce `target="_blank" rel="noopener noreferrer"`.
  - Normalize legacy plain text (strings without allowlisted block tags) into clean `<p>` paragraphs split on blank lines (`\n\n`) with safe line breaks (`<br>`).
  - Export helpers: `sanitizeAboutHtml(input)`, `normalizeAboutHtml(input)`, `aboutHtmlToPlainText(html)` (character count & empty checks), and `parseAndSanitizeAbout` AST parser/serializer.
- [x] **Update validation & mutation** ([`features/profile/schemas.ts`](file:///c:/dev/personal/linkedin-portfolio/features/profile/schemas.ts), [`features/profile/actions.ts`](file:///c:/dev/personal/linkedin-portfolio/features/profile/actions.ts)):
  - Update `aboutSchema` to accept sanitized rich text (max `15000` raw HTML chars) while verifying the stripped plain text is non-empty and `<= 5000` characters.
  - Sanitize `about` inside `updateAboutMessage` before saving to `personalInfo`.
- [x] **Add Vitest unit tests** ([`features/profile/lib/sanitize-about.test.ts`](file:///c:/dev/personal/linkedin-portfolio/features/profile/lib/sanitize-about.test.ts)):
  - Test XSS stripping (`<script>`, `onerror=`, `javascript:` hrefs, `data:` URLs, SVG payloads), allowlisted rich formatting preservation, legacy plain-text normalization, and empty-content rejection.
- [x] **Verify Phase 1:** `npm run format:check`, `npm run typecheck`, `npm run lint`, and `npm test -- features/profile/lib/sanitize-about.test.ts`.

---

## Phase 2: Owner-only rich-text editor in `EditAboutMessageDialog` `[DONE]`

- [x] **Ask permission & install Tiptap packages** (approved by owner):
  - `@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit`, `@tiptap/extension-link` installed cleanly without `--force` or `--legacy-peer-deps`.
- [x] **Build lazy-loaded rich-text editor** ([`AboutRichTextEditor.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/profile/components/dialogs/AboutRichTextEditor.tsx) & [`EditAboutMessageDialog.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/profile/components/dialogs/EditAboutMessageDialog.tsx)):
  - Replaced `TextFieldEditorDialog` usage in `EditAboutMessageDialog` with `EditorDialog` + `react-hook-form` + `AboutRichTextEditor`.
  - Added an accessible formatting toolbar (`Bold`, `Italic`, `Underline`, `Bullet list`, `Numbered list`, `Add or edit link` inline URL bar, `Remove link`, `Clear formatting`, `Undo`, `Redo`) using `aria-pressed` and `aria-label`, semantic tokens, and a live stripped plain-text character counter (`N / 5000`).
  - Initialized editor content via `normalizeAboutHtml(currentAbout)` so existing plain-text DB content opens cleanly formatted.
- [x] **Verify Phase 2:** `npm run format:check`, `npm run typecheck`, `npm run lint` passed cleanly; visitor bundle isolation stays guaranteed via `admin-dialogs.tsx` dynamic import and will be measured in Phase 4's production build.

---

## Phase 3: Tidy Engagements, About, Services & Skills containers `[DONE]`

- [x] **Standardize Engagements (`ProfileAnalytics`)** ([`ProfileAnalytics.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/profile/components/ProfileAnalytics.tsx)):
  - Standardized card padding (`p-4 sm:p-6`), aligned spacing with `ProfileBasicInfo`, and arranged the 3 metrics (`members`, `project reactions`, `project comments`) in a responsive `grid gap-4 sm:grid-cols-3` with clean icon tiles (`bg-secondary text-muted-foreground`).
- [x] **Upgrade About card (`ProfileAboutMessage` + client collapsible body)** ([`ProfileAboutMessage.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/profile/components/ProfileAboutMessage.tsx), [`ProfileAboutContent.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/profile/components/ProfileAboutContent.tsx)):
  - Standardized card padding (`p-4 sm:p-6`), updated heading to sentence-case `"About"`, sanitized and parsed rich text server-side via `normalizeAboutHtml` + `parseAndSanitizeAbout`, and rendered native React elements without `dangerouslySetInnerHTML`.
  - Added an accessible `"…see more"` / `"Show less"` toggle (`<button type="button" aria-expanded={...}>`) that measures multi-block rich-text overflow via `ResizeObserver` (`max-h-24 overflow-hidden` with card gradient fade when collapsed).
  - Kept the bottom `LinkedIn`, `portfolio`, and `GitHub` `LinkPreview` row separated cleanly with `border-t`.
- [x] **Tidy Services (`ProfileServices`)** ([`ProfileServices.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/profile/components/ProfileServices.tsx)):
  - Standardized card padding (`p-4 sm:p-6`) and replaced `🟢` emoji separators with wrapped semantic pill chips (`rounded-full border border-border bg-secondary/60 px-3 py-1.5`).
- [x] **Tidy Skills (`SkillsContent` & `ProfileSkills`)** ([`SkillsContent.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/profile/components/SkillsContent.tsx), [`ProfileSkills.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/profile/components/ProfileSkills.tsx)):
  - Standardized card padding (`p-4 sm:p-6`) and replaced brittle `max-h-69.25` height clipping with category slicing (first 3 categories when collapsed, all when expanded), scannable skill pills (`translate="no"`), `EmptyState size="compact"`, and an accessible full-width `<button type="button" aria-expanded={isExpanded}>` footer (`"Show all N skills"` / `"Show less"`).
- [x] **Verify Phase 3:** `npm run format:check`, `npm run typecheck`, `npm run lint`, and `sanitize-about.test.ts` (`11 passed`).

---

## Phase 4: Skeleton sync, full verification, visual check & backlog update `[DONE]`

- [x] **Sync skeletons** ([`ProfileSkeletons.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/profile/components/ProfileSkeletons.tsx), [`app/(routes)/profile/loading.tsx`](<file:///c:/dev/personal/linkedin-portfolio/app/(routes)/profile/loading.tsx>)):
  - Updated `ProfileAnalyticsSkeleton` to match the responsive 3-column layout and added matching skeletons for About, Services, and Skills cards.
- [x] **Run full verify gate:** `npm run format:check`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and first-load JS check (`@tiptap/*` isolated from visitor `/profile` chunks).
- [x] **Visual & interaction check:** Inspected `/profile` screenshots at 390px, 768px, and 1280px (light, dark, and green accent), verified zero document horizontal overflow, and verified `"…see more"` / `"Show less"` and `"Show all N skills"` / `"Show less"` toggles interactively.
- [x] **Update backlog:** Marked Task 9 `[DONE]` in this file and moved **Profile page sections** to **Already built** in [`docs/plans/project-posts-backlog.md`](file:///c:/dev/personal/linkedin-portfolio/docs/plans/project-posts-backlog.md).
