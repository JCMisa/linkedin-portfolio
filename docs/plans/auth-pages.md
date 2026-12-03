# Sign-in, sign-up and the "Me" menu

Backlog tasks 1 and 2 (`docs/plans/project-posts-backlog.md`). Today
`/sign-in` and `/sign-up` show Clerk's bare card in the middle of an empty
page, pushed down with hand-tuned margins (`mt-20`, `mt-36`). In the navbar,
only the avatar opens the account menu; "Me ▾" next to it is a dead label.

## Goal

- The auth pages look like part of the site: a two-column page on desktop
  (a panel about the portfolio on the left, the form on the right), one
  column on phones, in light and dark mode and with any accent.
- Clerk's form uses the site's tokens: card surface, pill buttons, accent,
  font, radius.
- After signing in, visitors land back where they started.
- The whole "avatar + Me ▾" block opens the account menu.

## What exists

- `app/(auth)/sign-in/[[...sign-in]]/page.tsx`,
  `app/(auth)/sign-up/[[...sign-up]]/page.tsx` and `app/(auth)/loading.tsx`
  (all `noindex`, and disallowed in `app/robots.ts`).
- `components/shared/AuthCardSkeleton.tsx`: placeholder sized like Clerk's
  card.
- `app/layout.tsx`: `<ClerkProvider appearance={{ theme: shadcn }}>`
  (`@clerk/ui/themes`), which already reads the site's CSS variables.
- `components/layout/Navbar.tsx`: `MeItem` (desktop) and a bare
  `UserButton` (phones).
- Sign-in links: the navbar, `AIChatbot`, `CommentComposer` and
  `CommentThread` go to plain `/sign-in`; `ConcernForm` and
  `LeaveFeedbackButton` already pass `redirect_url`.
- Packages: `@clerk/nextjs` 7.4, `@clerk/ui` 1.13. Read the `appearance`
  types and docs in `node_modules/@clerk/` before writing options: Clerk
  renamed some of them in recent majors.

## Model and effort per phase

| Phase                     | Model  | Effort | Why                                                  |
| ------------------------- | ------ | ------ | ---------------------------------------------------- |
| 1. Shared auth layout     | Sonnet | medium | Layout plus static-shell and heading rules           |
| 2. Clerk's form styling   | Sonnet | medium | Needs Clerk's `appearance` types read first          |
| 3. Side panel and wording | Sonnet | low    | One static component and copy                        |
| 4. Back where you started | Sonnet | low    | A small helper used in six places                    |
| 5. The "Me" menu          | Sonnet | medium | Replaces a Clerk widget; keyboard and screen readers |
| 6. Checks and docs        | Sonnet | low    | Runs the gates and screenshots, fixes what they find |

Nothing here needs Opus. Switch to it only if phase 2 hits Clerk options
that fight the site's styles and plain fixes don't work.

## Phase 1: shared auth layout

1. Add `app/(auth)/layout.tsx`: `<main id="main-content">` below the fixed
   navbar (no more per-page margins), a centered grid, max width about
   `5xl`:
   - **lg and up:** two columns, the panel (phase 3) on the left and the form
     on the right.
   - **Below lg:** the form first, with a short line under it (logo, one
     sentence, the privacy link). The full panel is hidden.
2. The two pages render only the Clerk component inside `<Suspense>`, as
   now (Clerk reads the URL).
3. Update `loading.tsx` and `AuthCardSkeleton` to mirror the new layout so
   nothing jumps when the form arrives.
4. Check whether the floating JCM AI button covers the form on phones. If
   it does, hide it on `/sign-in` and `/sign-up` (it's useless there anyway:
   the chat needs an account).
5. Headings: Clerk's card renders its own title. Check what tag it uses. The
   page must have exactly one `<h1>`, so the panel uses `h2`/`p`, or the
   panel takes the `h1` and Clerk's title is changed to `h2`.

**Done (2026-12-03).** Notes for later phases:

- Clerk's card title is the page's `<h1>`; the panel uses `h2`.
- The panel in `app/(auth)/layout.tsx` is a short stand-in. The shared layout
  can't tell sign-in from sign-up, so for phase 3's `variant` give each route
  segment its own small layout (or render the panel from the pages).
- `AuthCardSkeleton` needed no change: only its frame moved.
- The chatbot button is hidden on the auth pages by
  `features/chatbot/components/ChatbotDock.tsx`.

## Phase 2: Clerk's form in the site's style

1. Global options in `ClerkProvider` (`app/layout.tsx`), so the
   `UserButton` menu and the profile modal match as well:
   - keep the `shadcn` theme;
   - `variables` pointing at the CSS tokens (`var(--primary)`,
     `var(--background)`, `var(--card)`, the font and radius), never hex,
     so the accent and dark mode follow automatically;
   - check every accent preset in `app/globals.css`.
2. Options for the auth pages only (`appearance` on `<SignIn>` and
   `<SignUp>`, through one shared constant):
   - the card as a site card: `rounded-lg bg-card`, no border, no shadow;
   - pill buttons that match `components/ui/button.tsx`: primary filled,
     social buttons as `secondary`;
   - social buttons in a row on top, then the divider, then email;
   - the site logo in the header, or no Clerk logo at all;
   - footer links ("Don't have an account? Join now") in `text-primary`.
3. Keep Clerk's own error, verification-code and password-strength UI:
   restyle it, don't replace it.

**Done (2026-12-03).** Notes:

- Both appearance objects are in `lib/clerk-appearance.ts`.
- Clerk's CSS now has its own layer (`cssLayerName: "clerk"`, order declared
  at the top of `app/globals.css`). Before, it overrode Tailwind classes, so
  `elements` classes (and the navbar's avatar size) didn't apply.
- Not checked, as it needs a real account: the email-code step, the account
  menu and the profile modal (phase 6).

## Phase 3: the side panel and wording

1. A server component `AuthShowcase` (`components/shared/` or a new
   `features/auth/components/`), static so it stays in the prerendered
   shell:
   - `<Logo>`, a headline and one sentence. Sign-in: "Welcome back".
     Sign-up: "Join John's network".
   - Three or four perks with Lucide icons: react and comment on projects,
     ask JCM AI about John, talk to the voice assistant, leave feedback.
   - Optionally, a small preview built from real data (the latest
     project's image and title, or the number of projects) through an
     existing cached read. No member counts or names.
   - The privacy link and a "Back to the portfolio" link.
2. A `variant` prop switches the text between sign-in and sign-up. Visual
   detail (a soft `bg-primary-soft` wash or a pattern) uses tokens only.
3. Sentence-case copy and a `title` for each page through `pageMetadata()`
   with `robots` kept as `noindex`.

**Done (2026-12-03).** Notes:

- The frame moved from `app/(auth)/layout.tsx` to
  `features/auth/components/AuthFrame.tsx`; `sign-in/layout.tsx` and
  `sign-up/layout.tsx` pass its `variant`, and each segment has its own
  `loading.tsx` (`AuthFormLoading`).

**Redone the same day, after review: a LinkedIn-style page** (the panel and
form looked like two floating cards):

- **No main navbar or chatbot on auth pages.** They moved out of the root
  layout into `components/layout/SiteChrome.tsx`, rendered by
  `app/(routes)/layout.tsx`, `app/admin/layout.tsx`, `app/resume/layout.tsx`,
  `app/not-found.tsx` and `app/error.tsx` (those two replace the section's
  layout, so they bring it themselves). The home page and its `loading.tsx`
  moved into `app/(routes)/` (same URL). A new top-level section needs a
  layout that renders `<SiteChrome />`.
- `AuthFrame` is the whole page on `bg-card`: its own header (`Wordmark`
  "Misa [JC]" from `components/shared/Logo.tsx`, theme button, "Join now",
  "Sign in"), a big light headline over a flush Clerk form, the illustration
  on a light circle, and a footer.
- Illustration: Storyset "Instant information" (Freepik), from the owner's
  Figma file, turned into `AuthIllustration.tsx`; its colors are `--illo-*`
  variables in `app/globals.css` (the accent follows the theme). Its free
  license needs the "Illustration by Storyset" credit, which is in the
  footer: keep it.
- The big headline is Clerk's own title (the h1), worded through
  `authLocalization` (`features/auth/constants.ts`, passed to
  `ClerkProvider`) and styled in `authAppearance`. Don't target Clerk's
  internal classes (`.cl-…` selectors) in CSS: Clerk warns that they can
  break on updates ("structural CSS").
- `AuthShowcase` (perks, latest project) and the Clerk `localization`
  override are gone.

## Phase 4: back where you started

1. A helper (e.g. `signInHref(path)` in `lib/`) that builds
   `/sign-in?redirect_url=<encoded path>`.
2. Use it in the navbar (the current path), `AIChatbot`, `CommentComposer`
   and `CommentThread` (the project page, plus `?comment=` when replying).
3. Set `fallbackRedirectUrl="/"` on both components, and make sure
   "Join now" ↔ "Sign in" keep the `redirect_url` when switching between
   them. Clerk accepts only same-origin redirect URLs; don't loosen that.

**Done (2026-12-03).** Notes:

- `lib/sign-in-href.ts`: `signInHref(path)` (tested) and `withReturn()`.
- Links without a fixed target use
  `features/auth/components/SignInLink.tsx` (comes back to the current page,
  path only); the auth header uses `AuthSwitchLink`, which passes
  `redirect_url` on unchanged (Clerk rewrites it to a full URL).
- Checked in the browser signed out. Landing back after a real sign-in is
  for the owner (phase 6).

## Phase 5: the "Me" menu

Clerk's `UserButton` opens only from its own avatar, so wrapping it can't
make the label clickable. Replace it with the site's own menu:

1. `MeMenu` (`features/users/components/`): a shadcn `DropdownMenu` whose
   trigger is one `<button>` holding the avatar and "Me ▾" (desktop) or the
   avatar alone (phones, with `aria-label="Account menu"`).
2. Items, LinkedIn-style: a header with photo and name, "Manage account"
   (`useClerk().openUserProfile()`), "Admin" for the owner (UI only, the
   page checks on the server), and "Sign out" (`useClerk().signOut()`).
   Leave a spot for "View profile" (backlog task 13).
3. Keyboard and screen reader checks: Enter/Space/↓ open it, Esc closes it,
   focus returns to the trigger.
4. Remove the `UserButton` imports from the navbar if nothing else uses
   them.

**Done (2026-12-03).** Notes:

- `features/users/components/MeMenu.tsx` replaced both `UserButton`s
  (`variant="nav"` or `"icon"`). It isn't modal, so Clerk's profile dialog
  can take focus.
- Open, Esc, focus return and clicking "Me" were checked with a temporary
  fake user. "Manage account", "Sign out" and the owner's "Admin" item need
  a real sign-in (phase 6).

## Phase 6: checks and docs

1. `npm run typecheck`, `lint`, `test`, `format:check` and `build`; the
   build's route table should still show the auth pages with a static shell.
2. `visual-check` at 390, 768 and 1280 wide, light and dark, with two
   accent presets: sign-in, sign-up, the email-code step, forgot password,
   and the open "Me" menu.
3. Manual (owner): sign in with Google and with email; sign up a throwaway
   account (code email arrives, lands back on the right page); sign out from
   the new menu; open "Manage account".
4. Add an "Auth pages" note to `.claude/rules/ui-design.md` (the shared
   appearance constant and `signInHref`), mark tasks 1 and 2 done in the
   backlog, and suggest a commit message.

**Done (2026-12-03), except the owner's items.** Notes:

- All gates pass (98 tests); both auth routes keep a static shell.
- The size check found about +33 KB on every page, from this work: the root
  `error.tsx` / `not-found.tsx` imported the navbar (downloaded twice), and
  the "Me" menu shipped to visitors. Fixed: sections have their own
  `error.tsx` (`components/shared/RouteError.tsx`), the root 404 has only
  `PlainHeader`, and `MeMenu` loads with `next/dynamic`. Public pages are
  now about 9 KB over the earlier reference.
- Checked: sign-in and sign-up widths 390/768/1280 for overflow, the
  email-code step (a `+clerk_test` address, code never entered), the "Me"
  menu (temporary fake user) and a section error page.

**Still for the owner:** item 3 above, plus "Forgot password?" (it needs a
real account's email).

## Out of scope

- Custom forms built with Clerk's hooks (`useSignIn`): restyling Clerk's
  components keeps its security fixes and every verification step working.
- New sign-in methods: change those in the Clerk dashboard.
