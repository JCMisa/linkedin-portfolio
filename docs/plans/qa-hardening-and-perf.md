# QA Hardening, Performance & Reusability — Implementation Plan

Turns the findings from [`docs/qa-review-2026-12-12.md`](file:///c:/dev/personal/linkedin-portfolio/docs/qa-review-2026-12-12.md)
into three incremental, verified phases.

**Non-negotiables:**

- Keep client bundles zod-free on always-loaded routes; verify first-load JS
  improvements after bundle changes.
- Keep static page shells intact (`"use cache"` for shared reads, `<Suspense>`
  for per-user reads).
- Never run `npm run db:migrate` or `npm audit fix` without owner confirmation.

---

## Phase 1: Quick Wins — Security hardening, bundle cuts & hygiene

- [x] **Auth & `/contact/assistant` bundle cuts:**
  - Wrap `getSessionUser()` in `React.cache()` (`lib/auth.ts`).
  - Lazy-load `@vapi-ai/web` via `getVapi()` (`features/contact/lib/vapi-client.ts`,
    `features/contact/components/VoiceAgent.tsx`) and lazy-load `InquiryReview`
    with `next/dynamic`.
  - Move `recordProjectView` into `after()` in `POST /api/projects/[id]/view`
    and add 1-hour `sessionStorage` dedupe to `ProjectViewBeacon.tsx`.
  - Remove redundant `router.refresh()` in `MyChatHistory.tsx`.
- [x] **API caching & security hardening:**
  - Add `lib/api-route.ts` (`PRIVATE_NO_STORE`, `jsonPrivate`) and add
    `Cache-Control: private, no-store` to per-user and viewer-aware GET routes.
  - Rate-limit `markNotificationRead` (`lib/rate-limit.ts`,
    `features/notifications/actions.ts`).
  - Harden `lib/visitor.ts` (`x-vercel-forwarded-for` / `x-real-ip` first),
    `lib/sign-in-href.ts` (reject `/\` and control chars),
    `lib/security-headers.ts` (`form-action 'self'`), and
    `lib/og-image.tsx` (`getCoverDataUri` restricted to configured Cloudinary
    cloud, `redirect: "error"`, 5 MB cap, `f_jpg,q_auto:good,c_fill,g_auto,w_360,h_360`).
  - Validate `projectsQuerySchema.cursor` (`features/projects/schemas.ts`),
    restrict `transcriptMessageSchema.role` to `user | assistant`
    (`features/contact/schemas.ts`), sanitize `user.name` in
    `app/api/process-inquiry/route.ts` and `features/contact/lib/vapi-server.ts`,
    and fix `app/api/webhooks/clerk/route.ts` (remove 500 `details` leak, guard
    `user.deleted` `id`).
- [x] **Code hygiene & accessibility:**
  - Remove leftover `console.log` calls (`DeleteCertificate.tsx`,
    `DeleteProject.tsx`, `VoiceAgent.tsx`, `app/api/webhooks/clerk/route.ts`).
  - Remove dead `ChatOutcomeList` export (`features/admin/schemas.ts`).
  - Add `type="button"` to raw `<button>` elements in
    `CertificatePreviewCard.tsx` and `EmojiPanel.tsx`.
- [x] **Verify Phase 1:** `npm run typecheck`, `npm run lint`,
      `npm run format:check`, and targeted Vitest tests. _(Optional owner step:
      `npm audit fix` for dev-only `cross-spawn` / `minimatch` alerts.)_

---

## Phase 2: Performance, Caching & DB Indexes

- [x] **Client bundle & fetch reduction:**
  - Split `AIChatbot` trigger vs lazy `SignedInChatbot` (`next/dynamic`,
    `ssr: false`) and switch `machine.webp` to `loading="lazy"`.
  - Gate anonymous `/projects/[id]` `useProjectComments` (default sort) and
    `useProjectEngagement` initial fetches on signed-in users.
  - Change `refetchOnWindowFocus` in `features/notifications/hooks.ts` from
    `"always"` to `true`.
- [x] **Server caching & image optimization:**
  - Add `"use cache"` `getPublicProjectsFirstPage()` for anonymous `/` and
    `getFirstProjectsGridPage()` for `/projects`, and replace full-table
    `commentsSub` aggregation with a correlated subquery.
  - Enable `images.formats: ["image/avif", "image/webp"]` in `next.config.ts`
    and replace `width={1000}` placeholders (`EducationPreview`,
    `CertificatePreviewCard`, `PreferenceAndProfileLink`, `ProfileMotto`,
    `LatestWorkExperience`).
- [x] **Secondary DB indexes (`db-change` workflow):**
  - Add missing indexes in `db/schema.ts` on `Projects`, `Likes`, `Comments`,
    `ContactInquiries`, `ProjectShares`, `CommentReactions`, and `Certificates`.
  - Generate and review Drizzle migration (`npm run db:generate`); **owner runs
    `npm run db:migrate`**.
- [x] **Verify Phase 2:** `typecheck`, `lint`, `format:check`, targeted DB
      tests, `npm run build`, and `first-load-js.mjs`.

---

## Phase 3: Reusable UI Primitives, Server Helpers, Config Tightening & Tests

- [x] **Shared UI components & formatters:**
  - Extract `components/shared/StatusPill.tsx`,
    `components/shared/ConfirmDialog.tsx`, `components/shared/KpiTile.tsx`,
    `features/admin/components/FilterPills.tsx`, and
    `features/admin/components/AdminTabs.tsx`.
  - Centralize `Intl.DateTimeFormat` helpers in `lib/time.ts`, `plural()` in
    `lib/utils.ts`, and `hooks/use-media-query.ts`.
- [x] **Shared server helpers & config tightening:**
  - Extract `lib/analytics-recorder.ts`, unify `lib/keyset.ts` usage across
    `certificates/queries.ts` and `projects/queries.ts`, and hoist
    `firstParam()` / `localDayText()`.
  - Tighten `eslint.config.mjs` (`no-console`, `react/button-has-type`,
    `noUnused` rules in `eslint.config.mjs` (`no-console`,
    `react/button-has-type`, `no-unused-vars: error`) and `tsconfig.json`
    (`noFallthroughCasesInSwitch`, `noImplicitOverride`; Next.js 16 enforces
    `allowJs: true` during build).
- [x] **Test coverage & final verification:**
  - Add unit/DB tests for `lib/visitor.ts`, `lib/rate-limit.ts`,
    `features/projects/lib/view-recorder.ts`, `lib/keyset.ts`,
    `features/search/rank.ts`, and chatbot history ownership deletes.
  - Run full verify gate (`typecheck`, `lint`, `format:check`, `npm test`,
    `npm run build`, `first-load-js.mjs`, headless Chrome `visual-check`) and
    update `docs/plans/project-posts-backlog.md`.
