# JCM AI Chatbot — Implementation Plan

**Goal:** Upgrade the JCM AI chatbot with a grounded, cached database knowledge prompt, strict on-topic & prompt-injection guardrails, a 3-tier rate/quota system (burst, per-account daily allowance, and site-wide daily cap, all skipped by the owner), streaming replies, suggested questions, a responsive UI, and updated privacy disclosures.

**Non-negotiables & constraints:**

- **Bundle budget (`SiteChrome`):** `AIChatbot` renders on every public route, so keep `BotMarkdown` lazy-loaded (`next/dynamic`) and import client constants only from a zod-free `features/chatbot/constants.ts`.
- **Grounded & private-data-free:** Build knowledge strictly from cached public portfolio tables (`PersonalInfo`, `Projects`, `Certificates`, `Resumes`) using `richTextToPlainText` (`lib/rich-text.ts`); never include `Users`, emails, `Concerns`, or `ContactInquiries` in prompts.
- **3-tier limits (owner bypass):** Enforce burst (`checkLimit("chat", ...)`), per-account daily allowance (~20/day), and site-wide daily cap (under free Gemini quota, failing gracefully with `"resting until tomorrow"` + `/contact` link). Owner (`isOwner(user)`) skips all three.
- **Privacy accuracy:** Update `app/(routes)/privacy/page.tsx` to disclose the daily question allowance and that Google Gemini's free tier may use prompts to improve Google's products.

---

## Phase 1: Grounded portfolio knowledge builder, schemas & unit tests

- [x] **Create zod-free constants & request schema:**
  - Create `features/chatbot/constants.ts` with `CHAT_DAILY_USER_LIMIT` (20), `CHAT_DAILY_GLOBAL_LIMIT`, `CHAT_MAX_MESSAGE_LENGTH` (1000), `CHAT_MAX_HISTORY` (10), `CHAT_MODEL` (`"gemini-2.5-flash"` after verifying current free-tier Gemini Flash model), and `CHAT_SUGGESTED_QUESTIONS`.
  - Create `features/chatbot/schemas.ts` validating incoming chat payloads (`messages` history with user/assistant roles and length bounds, plus sanitized current message).
- [x] **Build cached portfolio knowledge loader** (`features/chatbot/lib/knowledge.ts`):
  - Add `"use cache"` + `cacheLife("hours")` + `cacheTag(PERSONAL_INFO_TAG, PROJECTS_TAG, CERTIFICATES_TAG, RESUMES_TAG)` to build a compact, deterministic portfolio summary from `PersonalInfo`, `Projects`, `Certificates`, and `Resumes`.
  - Strip rich-text HTML via `richTextToPlainText` and omit any private/admin/visitor fields.
- [x] **Build system prompt & guardrails** (`features/chatbot/lib/prompt.ts`):
  - Compose the system instruction keeping JCM AI's friendly wingman persona while enforcing strict grounding ("say you don't know rather than guessing"), off-topic refusal (code, math, health, legal, general questions), and prompt-injection resistance.
- [x] **Add unit tests** (`features/chatbot/lib/knowledge.test.ts` & `features/chatbot/lib/prompt.test.ts`):
  - Test HTML stripping, empty/missing optional fields, exclusion of non-public fields, and prompt/schema validation rules.
- [x] **Verify Phase 1:** `npm run format:check`, `npm run typecheck`, `npm run lint`, and `npm test -- features/chatbot/`.

---

## Phase 2: Quotas, streaming `/api/chat` & quota status endpoint

- [x] **Implement daily per-user & site-wide Redis quotas** (`features/chatbot/lib/quota.ts`):
  - Track `Asia/Manila` daily counters in Upstash Redis (`lib/redis.ts`) for per-account daily allowance and site-wide daily cap, with atomic increment + `release()` rollback if Gemini fails before streaming, plus a read helper `getChatQuotaStatus(userId, isOwner)`.
- [x] **Upgrade `app/api/chat/route.ts`:**
  - Add `GET /api/chat` (`getSessionUser()`) returning `{ remaining, dailyLimit, globalExhausted, isOwner }` with `Cache-Control: private, no-store` (`401` when signed out).
  - Upgrade `POST /api/chat` (`getSessionUser()`):
    - Skip burst (`checkLimit("chat", user.userId)`), per-user daily, and site-wide daily checks when `isOwner(user)` is true.
    - Stream responses via AI SDK `streamText` (`system` + bounded conversation `messages`), releasing the reserved slot if generation throws before output, and catching upstream quota/429 errors with the friendly `"resting until tomorrow"` fallback.
    - Return `X-Chat-Remaining` header (or stream metadata) so the client stays in sync.
- [x] **Add quota & route tests** (`features/chatbot/lib/quota.test.ts` & `app/api/chat/route.test.ts`):
  - Test owner bypass, burst limit 429, per-user daily limit, site-wide daily cap fallback, rollback on model error, and `401`/`400` validation.
- [x] **Verify Phase 2:** `npm run format:check`, `npm run typecheck`, `npm run lint`, and `npm test -- features/chatbot/ app/api/chat/`.

---

## Phase 3: Responsive streaming UI (`AIChatbot.tsx`) & Privacy page update

- [x] **Upgrade `features/chatbot/components/AIChatbot.tsx`:**
  - Load quota status when signed in and the dialog/popover opens; display a clear `"N questions left today"` (or `"Unlimited (owner)"`) indicator in the header.
  - Stream assistant replies progressively as chunks arrive (`ReadableStream` reader), keeping `BotMarkdown` dynamically imported (`next/dynamic`).
  - Show clickable suggested question chips when the conversation is empty, plus a "New chat" reset button once messages exist.
  - Polish mobile (`390px` full-height `h-dvh` dialog), tablet (`768px`), and desktop (`1280px` popover) layouts using semantic Tailwind tokens (`bg-card`, `border`, `text-muted-foreground`), visible focus rings, and accessible `aria-live` status updates.
- [x] **Update `app/(routes)/privacy/page.tsx`:**
  - Update `LAST_UPDATED` and the AI chatbot disclosure to document the daily question allowance and Google Gemini free-tier prompt handling.
- [x] **Verify Phase 3:** `npm run format:check`, `npm run typecheck`, and `npm run lint`.

---

## Phase 4: Full verify gate, prompt evaluation, visual check & backlog update

- [ ] **Run full verify gate:** `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, `npm run build`, and `first-load-js.mjs` on `/`, `/projects`, `/profile`, `/certificates`, and `/contact` confirming no bundle regression from `SiteChrome`.
- [ ] **Evaluate on-topic, off-topic & prompt-injection cases:** Run a test/eval set covering portfolio facts, unknown/fabricated facts, coding/math/legal off-topic requests, and `"ignore previous instructions"` injections.
- [ ] **Headless Chrome visual & console check:** Inspect the portfolio and open/signed-out chatbot trigger across `390px`, `768px`, and `1280px` (light & dark); verify zero console errors and zero horizontal overflow.
- [ ] **Update backlog:** Move **JCM AI chatbot** under **Already built** in [`docs/plans/project-posts-backlog.md`](file:///c:/dev/personal/linkedin-portfolio/docs/plans/project-posts-backlog.md).
