# Shared Rich Text for Projects, Experiences & Certificates — Implementation Plan [DONE]

**Goal:** Reuse the owner-only Tiptap rich-text editor and AST allowlist sanitizer across **Project**, **Experience**, and **Certificate** description fields (while keeping visitor inputs, testimonials, and skill blurbs as plain text), and ensure every preview card, search index, analytics matcher, and SEO metadata tag handles rich HTML cleanly with zero breakage or hydration errors.

**Non-negotiables & constraints:**

- **Zero visitor bundle bloat:** `RichTextEditor` stays strictly inside dialogs code-split via `admin-dialogs.tsx` (`next/dynamic`) behind `<AdminOnly>`. Visitors download **0 KB** of Tiptap.
- **No `dangerouslySetInnerHTML`:** `RichTextContent` renders native React JSX from sanitized `RichTextNode[]` (`p`, `br`, `strong`, `em`, `u`, `ul`, `ol`, `li`, safe `a` only).
- **No zod in client constants/display:** Zod validation lives in `lib/rich-text-schema.ts` (only imported by `schemas.ts` / lazy admin forms), while `RichTextContent` and `richTextToPlainText` stay zod-free.
- **Backwards-compatible with existing DB rows:** Legacy plain text (`\n\n` paragraphs) normalizes cleanly via `normalizeRichTextHtml` both when displayed and when opened in the editor. No DB migration needed (`description` columns are already `text` / `jsonb` strings).

---

## Phase 1: Shared rich-text sanitizer, editor & JSX renderer

- [x] **Extract & generalize pure-TS sanitizer** (`lib/rich-text.ts`, `lib/rich-text-constants.ts`, `lib/rich-text-schema.ts`):
  - Generalize `features/profile/lib/sanitize-about.ts` into `lib/rich-text.ts` (`RichTextNode`, `parseAndSanitizeRichText`, `serializeRichTextNodes`, `sanitizeRichTextHtml`, `normalizeRichTextHtml`, `richTextToPlainText`).
  - Keep `features/profile/lib/sanitize-about.ts` cleanly delegating/re-exporting (or migrate imports directly) and move/expand tests in `lib/rich-text.test.ts`.
  - Add `richTextFieldSchema({ label, required, maxPlain, maxHtml })` in `lib/rich-text-schema.ts` for consistent Zod validation across About, Projects, Experiences, and Certificates.
- [x] **Create reusable shared UI components:**
  - `components/forms/RichTextEditor.tsx`: generalized Tiptap editor (configurable `id`, `placeholder`, `maxLength`, `minHeightClassName`, `ariaLabel`, inline safe link bar, live plain-text character counter).
  - `components/shared/RichTextContent.tsx`: pure React JSX renderer for normalized/sanitized `RichTextNode[]` (semantic spacing for `<p>`, `<ul>`, `<ol>`, `<li>`, `<strong>`, `<em>`, `<u>`, `<a>` links using `text-primary`).
- [x] **Refactor Profile About to use shared modules:**
  - Update [`EditAboutMessageDialog.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/profile/components/dialogs/EditAboutMessageDialog.tsx), [`ProfileAboutMessage.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/profile/components/ProfileAboutMessage.tsx), and [`ProfileAboutContent.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/profile/components/ProfileAboutContent.tsx), removing `AboutRichTextEditor.tsx`.
- [x] **Verify Phase 1:** `npm run format:check`, `npm run typecheck`, `npm run lint`, and `npm test -- lib/rich-text.test.ts`.

---

## Phase 2: Safe plain-text extraction for SEO, Search, Cards & Analytics

- [x] **Update plain-text & analytics consumers to strip HTML via `richTextToPlainText`:**
  - [`lib/seo.ts`](file:///c:/dev/personal/linkedin-portfolio/lib/seo.ts) (`projectPostJsonLd` text field).
  - [`app/(routes)/projects/[id]/page.tsx`](<file:///c:/dev/personal/linkedin-portfolio/app/(routes)/projects/[id]/page.tsx>) (`generateMetadata` `toMetaDescription`).
  - [`features/search/queries.ts`](file:///c:/dev/personal/linkedin-portfolio/features/search/queries.ts) (`clip(richTextToPlainText(...))` for projects, experiences, certificates).
  - [`features/certificates/lib/dashboard.ts`](file:///c:/dev/personal/linkedin-portfolio/features/certificates/lib/dashboard.ts) (`inferCertificateIssuer`) & [`CertificateCard.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/certificates/components/CertificateCard.tsx).
  - [`features/profile/lib/experience-dashboard.ts`](file:///c:/dev/personal/linkedin-portfolio/features/profile/lib/experience-dashboard.ts) (`resolveRoleSkills`), [`ExperienceList.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/profile/components/experience/ExperienceList.tsx) (`matchesFilter`), & [`LatestWorkExperience.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/profile/components/experience/LatestWorkExperience.tsx).
  - [`ProjectGridCard.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/projects/components/ProjectGridCard.tsx) (uniform 2-line preview).
- [x] **Add unit test coverage:** Assert HTML tags strip cleanly in `lib/seo.test.ts`, `experience-dashboard.test.ts`, and `certificates/lib/dashboard.test.ts`.
- [x] **Verify Phase 2:** `npm run format:check`, `npm run typecheck`, `npm run lint`, and unit tests.

---

## Phase 3: Wire RichTextEditor & RichTextContent across Projects, Experiences & Certificates

- [x] **Projects:**
  - Validate & sanitize `description` in [`features/projects/schemas.ts`](file:///c:/dev/personal/linkedin-portfolio/features/projects/schemas.ts) + [`features/projects/actions/projects.ts`](file:///c:/dev/personal/linkedin-portfolio/features/projects/actions/projects.ts).
  - Swap `<Textarea>` for `<RichTextEditor>` in [`ProjectFormDialog.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/projects/components/ProjectFormDialog.tsx) (initialized with `normalizeRichTextHtml`).
  - Update [`PostCaption.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/projects/components/PostCaption.tsx) to keep collapsed feed previews 3-line clamped plain text (`…more`) while expanding or rendering `/projects/[id]` via `<RichTextContent>`.
- [x] **Experiences:**
  - Validate & sanitize experience `description` in [`features/profile/schemas.ts`](file:///c:/dev/personal/linkedin-portfolio/features/profile/schemas.ts) + [`features/profile/actions.ts`](file:///c:/dev/personal/linkedin-portfolio/features/profile/actions.ts).
  - Swap `<Textarea>` for `<RichTextEditor>` in [`ExperienceFields.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/profile/components/dialogs/ExperienceFields.tsx).
  - Update [`ExperienceCard.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/profile/components/experience/ExperienceCard.tsx) to replace naive string slicing (`DESC_PREVIEW_LIMIT`) with a height-measured collapsible `<RichTextContent>` + `"Show more"` / `"Show less"` toggle.
- [x] **Certificates:**
  - Validate & sanitize `description` in [`features/certificates/schemas.ts`](file:///c:/dev/personal/linkedin-portfolio/features/certificates/schemas.ts) + [`features/certificates/actions.ts`](file:///c:/dev/personal/linkedin-portfolio/features/certificates/actions.ts).
  - Swap `<Textarea>` for `<RichTextEditor>` in [`CertificateFormDialog.tsx`](file:///c:/dev/personal/linkedin-portfolio/features/certificates/components/CertificateFormDialog.tsx).
  - Keep `CertificateCard` 3-line summary plain text via `richTextToPlainText` and render formatted `<RichTextContent>` cleanly in the certificate view modal when present.
- [x] **Verify Phase 3:** `npm run format:check`, `npm run typecheck`, `npm run lint`.

---

## Phase 4: Full verification, multi-route visual & bundle check & backlog update

- [x] **Run full verify gate:** `npm run format:check`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and `first-load-js.mjs` across `/`, `/projects`, `/experiences`, `/certificates`, `/profile`, and `/contact` confirming **0 KB** Tiptap leakage into visitor chunks.
- [x] **Headless Chrome visual & console check:** Inspect `/`, `/projects`, a `/projects/<id>` detail page, `/experiences`, `/certificates`, and `/profile` at `390px`, `768px`, and `1280px` (light & dark); confirm zero console/hydration errors and zero horizontal overflow.
- [x] **Update backlog:** Mark this file `[DONE]` and log the shared rich-text upgrade under **Already built** in [`docs/plans/project-posts-backlog.md`](file:///c:/dev/personal/linkedin-portfolio/docs/plans/project-posts-backlog.md).
