# Analytics and housekeeping (backlog 20–23) — implementation plan

Adds unique post impression tracking, custom per-project Open Graph share
cards, and owner chatbot analytics with member-controlled deletion. Task **22
(Cloudinary cleanup job)** is already N/A because comment images upload on send
and failed saves discard unused uploads (`discardUnusedCommentImage`).

**Non-negotiables:**

- Keep client components zod-free (`constants.ts` for values; `schemas.ts` for
  forms and server validation).
- Derive actor/owner identity strictly from `getSessionUser()` / `assertOwner()`
  — never trust client-sent user IDs, and never store raw visitor IP addresses in
  Postgres (`visitorHash` stays in Upstash Redis rate-limit keys only).
- Keep static page shells intact (`<Suspense>` for per-user reads, `"use cache"`
  for shared reads, client beacon for post impressions so `/projects/[id]` stays
  prerendered).
- Use `db-change` workflow (`db/schema.ts` → `npm run db:generate` → owner runs
  `npm run db:migrate`) and keep [`app/(routes)/privacy/page.tsx`](file:///c:/dev/personal/linkedin-portfolio/app/%28routes%29/privacy/page.tsx)
  accurate.

---

## Phase 1: Database schema & migration (`db/schema.ts`, `db/relations.ts`)

- [x] **Add `ProjectViews` table (`20`):** `project_views` (`id` uuid PK,
      `projectId` uuid FK -> `projects.id` `onDelete: "cascade"`, `userId`
      integer nullable FK -> `users.id` `onDelete: "set null"`, `createdAt`
      timestamp defaultNow not null), with indexes `(projectId, createdAt)` and
      `(createdAt)`.
- [x] **Add `ChatLogs` table (`23`):** `chat_logs` (`id` uuid PK, `userId`
      integer not null FK -> `users.id` `onDelete: "cascade"`, `question` text
      not null, `outcome` `varchar(24)` not null with check constraint
      `('answered', 'refused', 'rate_limited', 'error')`, `createdAt` timestamp
      defaultNow not null), with indexes `(userId, createdAt)`,
      `(outcome, createdAt)`, and `(createdAt)`.
- [x] **Update `db/relations.ts` and generate migration:** Add relations on
      `Projects`, `Users`, `ProjectViews`, and `ChatLogs`. Run
      `npm run db:generate`, review the generated SQL in `db/migrations/`, and
      verify `npm run typecheck`, `npm run lint`, and `npm run format:check`.
      **Owner applies `npm run db:migrate`** before Phase 2+ queries run against
      Neon.

---

## Phase 2: Post impressions (20)

- [x] **Impression recording (`POST /api/projects/[id]/view`):**
  - Add `postView` rate limiter (`Ratelimit.slidingWindow(1, "1 h")`) in
    `lib/rate-limit.ts`.
  - Add `recordProjectView(req, projectId)` in
    `features/projects/lib/view-recorder.ts` (mirrors
    `features/resumes/record.ts`: ignores bots via `BOT_UA`, dedupes per visitor
    per post via `visitorHash`, links `userId` when signed in, never throws).
  - Add `POST /api/projects/[id]/view` validating `z.uuid()` and
    `getProjectById(id)`.
  - Add a lightweight client `<ProjectViewBeacon projectId={id} />` on
    `app/(routes)/projects/[id]/page.tsx` (fires once on mount without blocking
    the static prerendered shell).
- [x] **Admin post analytics (`features/admin/posts-queries.ts`, `/admin/posts`, `/admin/posts/[id]`):**
  - Add `"impressions"` to `POST_SORTS` (`features/admin/constants.ts`) and
    `PostMetric` (`features/admin/posts-queries.ts`).
  - Include `impressions: PostStat` (`current`, `previous`, `total`) in
    `getPostsAnalytics` and `getPostAnalytics` (plus daily `impressions` series).
  - Add the **Impressions** column/sort pill to `PostsTable.tsx` and the
    **Impressions** tile + trend series to `PostDetail.tsx` (`POST_METRICS`).
- [x] **Verify Phase 2:** Add DB tests in `features/admin/posts-queries.test.ts`
      covering impression counts, period comparisons, and sorting; verify
      `format:check`, `typecheck`, `lint`, and targeted `npm test`.

---

## Phase 3: Per-project share images (21)

- [x] **Project OG card renderer (`lib/og-image.tsx`):**
  - Add `renderProjectOgImage(project, stats)` rendering a `1200×630` PNG card
    with the portfolio branding, project title, category/tech tags, public
    engagement counts (`reactions`, `comments + replies`, `shares`), and project
    cover image (with clean fallback when absent).
  - Read `node_modules/next/dist/docs/` for `opengraph-image` / Cache
    Components route conventions in Next.js 16.4 before scaffolding routes.
- [x] **Route & metadata wiring:**
  - Add `app/(routes)/projects/[id]/opengraph-image.tsx` and
    `app/(routes)/projects/[id]/twitter-image.tsx` (using `getProjectById` and
    `getPublicPostStats`).
  - Update `generateMetadata` in `app/(routes)/projects/[id]/page.tsx` and
    `lib/seo.ts` (`pageMetadata`) so project pages advertise the generated
    per-project share card for `openGraph.images` and `twitter.images` while
    `projectPostJsonLd` keeps the raw project screenshot.
- [x] **Verify Phase 3:** Verify production build prerendering/rendering of
      project OG images, `format:check`, `typecheck`, and `lint`.

---

## Phase 4: Chatbot analytics for the owner & member data controls (23)

- [ ] **Outcome classification & logging (`features/chatbot/lib/analytics.ts`, `app/api/chat/route.ts`):**
  - Add `classifyChatOutcome(replyText)` (pure helper distinguishing answered
    vs off-topic/injection refusals) and `recordChatLog(...)` in
    `features/chatbot/lib/analytics.ts`.
  - Log visitor chat turns in `app/api/chat/route.ts` via `after()` on stream
    completion, rate-limit/quota denial, and upstream/model errors (never
    blocking or failing the chat response, and excluding owner test chats from
    visitor analytics).
- [ ] **Member self-service history & deletion (`/contact/assistant`):**
  - Add `getMyChatLogs(userId)` (`features/chatbot/queries.ts`) +
    `GET /api/chat/history` (signed-in user's own rows only).
  - Add `deleteChatLog` and `clearChatHistory` (`authActionClient`) in
    `features/chatbot/actions.ts` with strict `eq(ChatLogs.userId, ctx.user.id)`
    ownership checks.
  - Add a `"Your chatbot questions"` management card on
    `app/(routes)/contact/assistant/page.tsx` (inside `<Suspense>`) so members
    can inspect and delete individual questions or clear all.
- [ ] **Owner analytics page (`/admin/chatbot`):**
  - Add `Chatbot` section to `ADMIN_SECTIONS` (`features/admin/constants.ts`,
    `AdminNav.tsx`).
  - Add `features/admin/chatbot-queries.ts` (all reads call `assertOwner()`):
    windowed KPIs (`answered`, `refused`, `rate_limited`, `error`, unique
    chatters, plus today's Manila global Redis usage), daily `TrendChart`
    series, and keyset-paginated recent questions list with links to
    `/admin/users/[id]`.
  - Add `app/admin/chatbot/page.tsx` + `loading.tsx`.
- [ ] **Update `app/(routes)/privacy/page.tsx`:** Document stored AI chatbot
      questions/outcomes, `/contact/assistant` deletion controls, and account
      deletion cascade; bump `LAST_UPDATED` if date changes.
- [ ] **Verify Phase 4:** Add unit/DB tests in
      `features/chatbot/lib/analytics.test.ts` and
      `features/admin/chatbot-queries.test.ts` (and update
      `app/api/chat/route.test.ts` for non-blocking logging); run `format:check`,
      `typecheck`, `lint`, and targeted `npm test`.

---

## Phase 5: Full verify gate, visual check & backlog update

- [ ] **Run full verify gate:** `npm run typecheck`, `npm run lint`,
      `npm run format:check`, `npm test`, `npm run build`, and `first-load-js.mjs`
      on `/`, `/projects`, `/projects/[id]`, `/contact/assistant`, `/privacy`.
- [ ] **Headless Chrome visual & console check:** Verify `/projects/[id]`,
      `/contact/assistant`, and `/privacy` across `390px`, `768px`, and `1280px`
      in light & dark mode with zero console errors and zero horizontal overflow
      (plus verify `/projects/[id]/opengraph-image` returns a valid `image/png`).
- [ ] **Update backlog:** Move tasks **20–23 (Analytics and housekeeping)**
      under **Already built** in
      [`docs/plans/project-posts-backlog.md`](file:///c:/dev/personal/linkedin-portfolio/docs/plans/project-posts-backlog.md).
