# Project posts: what's built and what's next

The LinkedIn-style post redesign (8 phases) was finished on 2026-12-01. Its
phase-by-phase plan and notes are in git history as
`docs/plans/linkedin-post-redesign.md` (this file's old name).

## Already built (so new work doesn't re-discover it)

- **Reactions:** six types in the `likes` table (`type` column, one per
  user per project); comment reactions in `comment_reactions`. Icons are
  Fluent Emoji (MIT) in `public/reactions/`.
- **Comments:** one level of replies (`parentId`), edit, owner-only hide,
  delete, one image (Cloudinary `jcm/comments/`) or GIF (GIPHY) per comment.
  Rules in `features/projects/lib/comment-writes.ts`, tested against the
  database.
- **Shares:** `project_shares` (channel, `userId` when signed in).
- **Feed card:** activity line, author header, clamped caption, hashtags,
  link preview, `PostStats` and the React · Comment · Share bar. The project
  page reuses them (`ProjectEngagementBar`).
- Component rules: `.claude/rules/ui-design.md`, "Posts, reactions and
  comments".
- **Admin post analytics** (finished 2026-12-02): `/admin/posts` (sortable
  list, `?view=hidden` for hidden comments) and `/admin/posts/[id]`. Reads are
  in `features/admin/posts-queries.ts`; the window and day helpers are in
  `features/admin/sql.ts`; `TrendChart` takes any series. The overview shows
  reactions, comments and shares.
- **Project page redesign** (finished 2026-12-03, plan in git history as
  `docs/plans/project-page-redesign.md`): `/projects/[id]` is the feed post
  opened up, in three columns. Public numbers come from `getPublicPostStats`,
  "More projects" from `getMoreProjects`, structured data from
  `projectPostJsonLd` (`lib/seo.ts`).

- **Notifications and activity** (finished 2026-12-03, plan in git history
  as `docs/plans/notifications.md`): a navbar bell (`features/notifications/`),
  `/admin/activity`, and `?comment=` links that open a comment's thread.
  Rules: `.claude/rules/data-layer.md`, "Notifications and activity".
- **Auth pages and the "Me" menu** (finished 2026-12-03, plan in git history
  as `docs/plans/auth-pages.md`): LinkedIn-style `/sign-in` and
  `/sign-up` (`features/auth/`, own header and footer, no navbar or
  chatbot), Clerk styled in `lib/clerk-appearance.ts`, return-to-page links
  (`lib/sign-in-href.ts`) and `MeMenu` instead of Clerk's `UserButton`. The
  navbar and chatbot come from `SiteChrome` in each section's layout.
  Rules: `.claude/rules/ui-design.md`, "Auth pages", and
  `.claude/rules/routes-seo.md`.
- **Comment images upload on send** (2026-12-03): the image stays in the
  browser until the comment is sent, and a failed save deletes it
  (`discardUnusedCommentImage`), so removed or abandoned images never reach
  Cloudinary. Images left by project and account deletes before 2026-12-01
  weren't found in `jcm/comments/` (2026-12-03), so there's no cleanup job.
- **Theme icon and translation** (finished 2026-12-03, plan in git history
  as `docs/plans/theme-and-translation.md`): the theme button is a palette.
  A language button (navbar from `lg`, ☰ menu below) translates the page
  into Filipino, Japanese, Spanish or Chinese with the browser's built-in
  translator (`features/translation/`), and comments have "See
  translation". Rules: `.claude/rules/ui-design.md`, "Translation".
  **Owner:** only tested with a stand-in translator; try each language in
  desktop Chrome.
- **Projects page dashboard** (finished 2026-12-09, plan in git history as
  `docs/plans/projects-dashboard.md`): `/projects` is a full-width dashboard
  (profile/certificates/footer aside dropped) with a KPI strip (`ProjectsKpiRow`),
  adaptive month/quarter/year chart (`ProjectsTimelineChart`), and
  click-to-filter category/stack breakdown (`ProjectsBreakdown`) over a
  1/2/3-column grid of redesigned `ProjectGridCard`s carrying public
  engagement counts (`searchProjectsPage`). Aggregation in
  `features/projects/lib/dashboard.ts`; cached stats in
  `getProjectsDashboardStats`.
- **Shadcn charts** (finished 2026-12-09): installed `recharts` + `react-is`
  with `components/ui/chart.tsx` and upgraded `TrendChart`,
  `ProjectsTimelineChart`, `ProjectsBreakdown`, `ExperienceTimelineChart`, and
  `ExperienceBreakdown` (public dashboard charts lazy-loaded via
  `next/dynamic` with `ssr: false`).
- **Experience page dashboard** (finished 2026-12-09, plan in git history as
  `docs/plans/experience-dashboard.md`): `/experiences` is a full-width
  dashboard (sidebar aside dropped) with `ExperienceKpiRow` (merged-interval
  tenure, roles, companies, skills used), `ExperienceTimelineChart` (range
  bars), click-to-filter `ExperienceBreakdown`, and redesigned
  `ExperienceCard`s with search, status toggle, and `#experience-<id>` anchors.
  Optional `company` and `skills` fields live in `ExperiencesType` (`jsonb`).
  Aggregation in `features/profile/lib/experience-dashboard.ts`; cached read in
  `getExperienceDashboardData`.
- **Certificates page dashboard** (finished 2026-12-09, plan in git history as
  `docs/plans/certificates-dashboard.md`): `/certificates` is a full-width
  dashboard (sidebar aside dropped) with `CertificatesKpiRow` (total, issuers,
  latest year, top issuer), lazy-loaded shadcn `CertificatesYearChart` and
  `CertificatesIssuerChart` wired to `?year=` / `?q=` filters, and a
  1/2/3-column grid of redesigned `CertificateCard`s with lightbox modal.
  Issuer inference and stats in `features/certificates/lib/dashboard.ts`;
  cached stats in `getCertificatesDashboardStats`.
- **Profile page header** (finished 2026-12-09, plan in git history as
  `docs/plans/profile-header.md`): fixed `ProfileBasicInfo` cover framing
  (`h-32 sm:h-44 lg:h-52`), 50% avatar overlap (`size-24 sm:size-36 lg:size-40`),
  flow action row (`Message` + `Resume`), and `ProfileCard` `object-cover`
  cropping. Switched photo triggers to `<CameraIcon>`, `EditIconButton` +
  `EditAboutMessageDialog` to `<PencilIcon>`, and added a top-right intro
  edit menu.
- **Profile page sections** (finished 2026-12-09, plan in git history as
  `docs/plans/profile-sections.md`): standardized `p-4 sm:p-6` section spacing
  on `/profile`; redesigned `ProfileAnalytics` (3-column `sm:grid-cols-3` metric
  tiles) and `ProfileServices` (semantic pill chips replacing `🟢` emojis);
  upgraded `SkillsContent` to preview 3 categories with scannable skill pills
  and an accessible `"Show all N skills"` / `"Show less"` `<button>`; upgraded
  `About` to safe rich text (`@tiptap/react` lazy-loaded inside
  `admin-dialogs.tsx`, pure-TS allowlist sanitizer `sanitize-about.ts` with
  legacy plain-text `<p>` normalization on save and server-side display, and
  `"…see more"` / `"Show less"` toggle in `ProfileAboutContent`).
- **Profile page Featured projects** (finished 2026-12-09, plan in git history as
  `docs/plans/profile-featured.md`): replaced `LatestProjects` with
  `FeaturedProjects` on `/profile` backed by `projects.featured` (`boolean`,
  default `false`), `setProjectFeatured` (`adminActionClient`), and cached
  `getFeaturedProjects`; added owner toggle controls in `ProjectFormDialog` and
  lazy-loaded `FeaturedToggleButton` on `ProjectGridCard` / `ProjectPostCard`,
  reusing `components/ui/carousel.tsx` (`dragFree`, `cursor-grab`,
  scrollbar-free, bordered cards).
- **Profile page Skills link** (finished 2026-12-09, plan in git history as
  `docs/plans/profile-skills-link.md`): added `lib/scroll-to-hash.ts` and
  `components/shared/HashLink.tsx` honoring `prefers-reduced-motion: reduce`,
  added `scroll-mt-18` and mount/`hashchange` alignment on `SkillsContent`, and
  wired `/profile#skills` smooth/reduced scrolling across `Navbar` (desktop +
  mobile `<SheetClose>`), `Footer`, and `SearchPalette`.
- **Profile page edge fades** (finished 2026-12-09, plan in git history as
  `docs/plans/profile-edge-fades.md`): added `lib/edge-fade.ts` and dynamic
  `edgeFade` support in `components/ui/carousel.tsx` listening to Embla
  `"reInit"`, `"select"`, and `"scroll"` events so `ProfileTestimonials`
  (`Top Voices`) and `FeaturedProjects` (`Featured`) fade on the left and right
  edges only when more content can scroll in that direction.
- **Shared rich text for Projects, Experiences & Certificates** (finished
  2026-12-10): extracted the pure-TS allowlist AST sanitizer
  (`lib/rich-text.ts`), zod-free defaults (`lib/rich-text-constants.ts`), and
  `richTextFieldSchema` (`lib/rich-text-schema.ts`); created shared
  `<RichTextEditor>` (lazy-loaded only inside `admin-dialogs.tsx`, 0 KB Tiptap
  in visitor chunks) and `<RichTextContent>` (native JSX renderer, zero
  `dangerouslySetInnerHTML`); stripped HTML safely via `richTextToPlainText`
  across SEO/JSON-LD, search index, skill/issuer matchers, and preview cards;
  and wired rich-text editing and display across About, Projects
  (`PostCaption`), Experiences (`ExperienceCard`), and Certificates
  (`CertificateCard` view modal).
- **Member profiles** (finished 2026-12-10): private `/admin/users/[id]` profile
  pages (`MemberHeader`, `MemberTabs`, `MemberCommentsRows`,
  `MemberReactionsRows`, `MemberSharesRows`) guarded by `assertOwner()` (404
  for non-owners, `noindex`, excluded from sitemap) with server-only queries
  (`features/admin/member-queries.ts`), 30-item keyset pagination via
  `GET /api/admin/member-activity`, and owner-only profile links across `/admin`
  tables, `TopEngagers`, `HiddenComments`, `ActivityRow` (sibling actor/target
  links), owner notification bell, and `CommentItem` (client-gated on
  `isAdmin`).
- **JCM AI chatbot** (finished 2026-12-12, plan in git history as
  `docs/plans/jcm-ai-chatbot.md`): grounded streaming assistant powered by
  `gemini-3.5-flash-lite` (`@ai-sdk/google` and AI SDK 7) reading a
  `"use cache"` DB/portfolio knowledge builder (`features/chatbot/lib/knowledge.ts`,
  `queryPortfolioKnowledge`, `getPortfolioKnowledge`) and wingman guardrail
  prompt (`features/chatbot/lib/prompt.ts`). Enforces Upstash Redis `Asia/Manila`
  daily quotas (`CHAT_DAILY_USER_LIMIT = 20`, `CHAT_DAILY_GLOBAL_LIMIT = 400`,
  `reserveChatQuota` with pre-output rollback + owner bypass) alongside the 5/5m
  burst limit via `GET /api/chat` and streaming `POST /api/chat`, with
  `AIChatbot.tsx` (quota indicator, `ReadableStream` progressive rendering,
  `CHAT_SUGGESTED_QUESTIONS` chips, "New chat" reset, responsive `h-dvh` dialog
  & popover, and updated `/privacy` notice). **Owner:** keep billing off the
  Gemini API key's Google Cloud project so the worst case is the "resting until
  tomorrow" fallback, never a charge.
- **Comments and notifications** (finished 2026-12-12, plan in git history as
  `docs/plans/comments-and-notifications.md`):
  - **"Most relevant" comment sorting (15):** `COMMENT_SORTS` (`relevant` default,
    `recent`) with deterministic epoch + reactions + replies SQL scoring and
    keyset pagination in `features/projects/queries.ts` + `GET /api/projects/[id]/comments`,
    wired to a `Select` sort control in `CommentsSection.tsx`.
  - **Member headlines (16):** nullable `users.headline` (`varchar(120)`),
    exposed via `Viewer` (`lib/auth.ts`) and `ProjectComment["author"]`,
    rendered in `CommentItem.tsx` (`author.isOwner ? ownerHeadline : author.headline || "Member since …"`),
    and editable via rate-limited `updateHeadline` (`features/users/actions.ts`)
    and lazy-loaded `EditHeadlineDialog` from `MeMenu.tsx`.
  - **`@mentions` autocomplete & persistence (17):** `comment_mentions` table,
    `getCommentParticipants` + signed-in `GET /api/projects/[id]/participants`,
    server-side verification/sync (`extractMentionIds` / `syncCommentMentions` in
    `features/projects/lib/comment-writes.ts`), accessible `@<query>` listbox
    popover in `CommentComposer.tsx`, and boundary-safe highlighting in
    `CommentItem.tsx`.
  - **Expanded visitor notifications & single-item read (18–19):**
    `readNotifications` (`features/notifications/queries.ts`) now includes the
    owner's comment reactions and non-self `@mentions` on visible comments
    (deduplicated against replies), plus `notification_reads` per-item read
    markers (`markNotificationRead`, `markAllNotificationsRead`), header **"Mark
    all read"**, click-to-read + sibling single-row read buttons in
    `NotificationList.tsx`, and updated `/privacy` disclosures.
- **Analytics and housekeeping** (finished 2026-12-12, plan in git history
  as `docs/plans/analytics-and-housekeeping.md`):
  - **Post impressions (20):** `project_views` table, `postView` (`1/1h` per
    visitor per post) Upstash limiter, `recordProjectView`
    (`features/projects/lib/view-recorder.ts`) + `POST /api/projects/[id]/view`,
    non-blocking `<ProjectViewBeacon />` on `/projects/[id]`, and
    `impressions` sorting, table column, stat tile, and daily trend series in
    `features/admin/posts-queries.ts`, `PostsTable.tsx`, and `PostDetail.tsx`.
  - **Per-project share images (21):** `renderProjectOgImage` (`lib/og-image.tsx`)
    with cached Cloudinary PNG crop + fallback, `renderProjectOgImageById`
    (`features/projects/lib/og.ts`), colocated `opengraph-image.tsx` and
    `twitter-image.tsx` under `app/(routes)/projects/[id]/`, and `routeImage`
    wiring in `lib/seo.ts` (`pageMetadata`) while `projectPostJsonLd` keeps
    the raw project screenshot.
  - **Cloudinary cleanup job (22):** N/A (comment images upload on send and
    failed saves delete unused uploads via `discardUnusedCommentImage`).
  - **Chatbot analytics & member data controls (23):** `chat_logs` table,
    `classifyChatOutcome` & non-blocking `recordChatLog`
    (`features/chatbot/lib/analytics.ts`) logged via `after()` in `POST /api/chat`
    (owner test chats excluded), member history & deletion via
    `GET /api/chat/history`, `deleteChatLog` / `clearChatHistory`, and
    `MyChatHistory` on `/contact/assistant`, owner-only `/admin/chatbot` KPIs,
    Manila global Redis cap, daily `TrendChart`, and keyset-paginated logs
    (`features/admin/chatbot-queries.ts`), plus updated `/privacy` disclosures.
- **QA hardening, performance & shared primitives** (finished 2026-12-12,
  plan `docs/plans/qa-hardening-and-perf.md`, review `docs/qa-review-2026-12-12.md`):
  - **Security & reliability (Phase 1):** CSRF `Origin` guard on `POST /api/chat`
    with unit tests (`app/api/chat/route.test.ts`), tightened CSP (`img-src` /
    `connect-src`), hardened `visitorHash` IP header precedence, normalized
    `signInHref` (`lib/sign-in-href.ts`), removed debug logs, and fixed error
    handling across `SignedInChatbot`, `MyChatHistory`, `MyConcerns`, and
    `AdminProfileEditor`.
  - **Performance, caching & DB indexes (Phase 2):** added `"use cache"` to
    `getOtherProjects`, `getFeaturedProjects`, `getProjectsDashboardStats`,
    `getCertificatesDashboardStats`, `getCertificatesInitialPage`, and
    `getExperienceDashboardData` (with tag invalidations across admin/project/
    certificate/profile actions); hoisted project comment reads out of
    correlated subqueries (`projects/queries.ts`); added composite `pg_trgm` /
    B-tree / partial indexes in `db/schema.ts` (migration
    `0020_fast_mikhail_rasputin.sql`); added `sizes` hints and dynamic
    imports for heavy dialogs/markdown.
  - **Shared primitives, server helpers, config & tests (Phase 3):** extracted
    `StatusPill`, `ConfirmDialog`, `KpiTile`, `FilterPills`, `AdminTabs`,
    `hooks/use-media-query.ts`, centralized formatters in `lib/time.ts` /
    `plural()` in `lib/utils.ts`, shared `lib/analytics-recorder.ts`,
    `lib/keyset-patterns.ts` + unified `lib/keyset.ts`, `firstParam()`,
    `localDayText()`, and `features/chatbot/lib/history-writes.ts`; tightened
    `tsconfig.json` and `eslint.config.mjs`; added tests for `lib/visitor.ts`,
    `lib/rate-limit.ts`, `features/projects/lib/view-recorder.ts`,
    `lib/keyset.ts`, `features/search/rank.ts`, and chatbot history writes.
- **Profile GitHub contributions banner & highlight carousel** (finished
  2026-12-13): replaced the profile card cover image overlay with a live
  cached GitHub GraphQL contribution calendar (`features/profile/lib/github-contributions.ts`,
  `GitHubContribBackdrop.tsx`, `GitHubContribGrid.tsx`) with GitHub-calibrated
  dark/light levels, theme-accent support (`--contrib-*` in `app/globals.css`),
  hover daily readouts, and clickable year pills; added `ProfileHighlightCarousel.tsx`
  and fixed `edgeFade` button contrast in `components/ui/carousel.tsx`.
- **Central portfolio content management (`/admin/profile`)** (finished
  2026-12-13, plan `docs/plans/central-profile-cms.md`):
  - **Phase 1:** Added `coreProfileSchema` (`features/profile/schemas.ts`),
    `updateCoreProfile` (`features/profile/actions.ts`), unit tests
    (`features/profile/schemas.test.ts`), Admin sidebar `Profile` section,
    owner-only **Edit profile** item in `MeMenu.tsx`, and `/admin/profile`
    `Basic info` unified form (`CoreProfileForm.tsx`).
  - **Phase 2:** Added `ExperienceSkillsTab.tsx` (Experiences CRUD + batch edit,
    Skills, Services, Top Voices), `CredentialsTab.tsx` (`getAllCertificates`
    CRUD + `ResumesEditorDialog` & download links), and `AddProjectButton` in
    `app/admin/posts/page.tsx`.

## Known behavior (by design)

- Activity from the owner's **other** accounts shows like a visitor's, in the
  bell, the activity line and the admin counts (only `OWNER_CLERK_USER_ID`
  is excluded).
- The bell shows "9+" the first time: nothing is marked seen yet.
- Replies written before `comments.replyToId` notify the top-level comment's
  author, as does a reply whose answered reply was later deleted.
- "Reactions over time" counts new reactors only (changing a reaction isn't
  new). Deleted posts and their activity don't appear in the analytics.
- `/admin/posts` returns every project, unpaged: fine for dozens, page it if
  there are hundreds.
- The Posts nav badge counts hidden comments, but its screen-reader text
  reads "waiting", like the other badges.
- Translation works only where the browser has the Translator API (desktop
  Chrome 138+); elsewhere the button explains the browser's own Translate.
  Search engines see English only. Headless Chrome reported Filipino as
  unavailable. Long navbar labels are cut with "…".

## Suggested next tasks

Tasks 1–23 (sign-in pages, "Me" menu, theme icon, translation, projects
dashboard, experience dashboard, certificates dashboard, profile header,
profile sections, featured projects, skills link, edge fades, member profiles,
JCM AI chatbot, comments & notifications, analytics & housekeeping, and
QA hardening & performance) are done.
