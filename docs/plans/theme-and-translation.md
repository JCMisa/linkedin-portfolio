# Theme button icon and one-click translation

Backlog tasks 3 and 4 (`docs/plans/project-posts-backlog.md`). The navbar's
theme button shows a sun/moon, but it opens light/dark mode **and** the accent
picker. The site is English only, with no way to read it in another language
short of the browser's own menu.

## Goal

- The theme button's icon says "appearance", not just "dark mode".
- A language button in the navbar translates the page into Filipino,
  Japanese, Spanish or Chinese (Simplified) in one click, and "Show original"
  undoes it.
- Translation happens **in the visitor's browser**: no API key, no card, no
  server cost, and no text leaves the device.
- Comments (other people's words) stay as written unless the visitor asks,
  per comment, with "See translation".

## Decision: the browser's built-in translator (2026-12-03)

Chosen over the two other options in the backlog (a fixed list translated
ahead of time with `/[lang]/` routes, or Gemini at request time), which mean
moving about 70 components' text into dictionaries and, for Gemini, sharing
the chatbot's free daily quota.

The **Translator API** is built into desktop Chrome (138 and later): the
browser downloads a small language model once per language pair, then
translates on the device. Calls, roughly (check the current docs when
building, the API is new):

```ts
"Translator" in self; // supported at all?
await Translator.availability({ sourceLanguage: "en", targetLanguage: "ja" });
// "unavailable" | "downloadable" | "downloading" | "available"
const t = await Translator.create({
  sourceLanguage: "en",
  targetLanguage: "ja",
  monitor(m) {
    m.addEventListener("downloadprogress", (e) => e.loaded);
  },
});
await t.translate("Hello");
```

- `create()` needs a click (user activation) when the model must be
  downloaded first; when it's already `"available"` it doesn't.
- The **LanguageDetector** API (same family) tells a comment's language, for
  "See translation".
- Not available in Firefox, Safari or mobile Chrome. There, the button
  explains how to use the browser's own Translate (Chrome Android menu →
  Translate, Safari → aA → Translate page, Firefox → translation icon in the
  address bar), which also works on this site once phase 4 marks what not
  to translate.
- TypeScript 6's DOM types don't include these APIs yet. Declare the small
  part we use in our own `.d.ts` rather than adding a types package.
- Filipino (`fil`) may not be offered by Chrome's translator. Phase 2 checks
  each language with `availability()`; the menu greys out any that return
  `"unavailable"` with a short reason, rather than hiding them.

**Free services looked at and not used:** the Google Translate website
widget (closed to new sites, adds Google tracking, and its `<font>`
rewriting is a known cause of React crashes); LibreTranslate's hosted API
(needs a paid key); MyMemory (free with no key, but sends the page's text to
a third party, about 5,000 characters a day per visitor without an email,
mixed quality). If browsers other than Chrome turn out to matter, MyMemory is
the fallback to revisit, with a privacy-page entry.

## What exists

- `components/layout/ModeToggle.tsx`: the theme popover (Display: light,
  dark, system; Theme color: `AccentPicker`). `variant="nav"` is the desktop
  nav item (icon over "Theme"), the default is the phone icon button.
- `components/layout/Navbar.tsx`: desktop right group is
  `ModeToggle` · `NotificationBell` · `MeMenu` | About, Contact, Privacy;
  phones show `ModeToggle` · bell · `MeMenu` · `MenuSheet`. The phone bar is
  already full at 390 px.
- `lib/accent.ts`: the accent is saved in `localStorage` and applied by an
  inline script. The language choice is saved the same way.
- `app/layout.tsx`: `<html lang="en">`.
- `app/(routes)/privacy/page.tsx`: lists the services that see visitor data
  (Gemini, Vapi, Resend…).
- Comments: `features/projects/components/CommentItem.tsx` renders the body.
- Vitest runs in a `node` environment (no DOM), so DOM code is checked by
  hand in Chrome; the pure helpers get unit tests.
- Icons: `lucide-react` has `Palette` and `Languages`.

## Model and effort per phase

| Phase                        | Model  | Effort | Why                                                       |
| ---------------------------- | ------ | ------ | --------------------------------------------------------- |
| 1. Theme button icon         | Sonnet | low    | One icon swap in two variants                             |
| 2. Translation engine        | Sonnet | high   | DOM walking alongside React, hydration and streaming      |
| 3. Language button           | Sonnet | medium | New navbar item, download progress, unsupported browsers  |
| 4. What stays as written     | Sonnet | medium | `translate="no"` across features, per-comment translation |
| 5. Privacy, rules and checks | Sonnet | low    | Copy, docs, gates and screenshots                         |

Nothing here needs Opus. Switch to it for phase 2 only if React keeps
undoing translations or hydration errors won't go away with the steps below.

## Phase 1: theme button icon

1. In `ModeToggle.tsx`, replace the animated sun/moon pair with one
   `Palette` icon in both variants (no rotate/scale classes left behind).
2. Keep the "Theme" label under the desktop icon and
   `aria-label="Appearance settings"`.
3. Look at both variants in light and dark mode at 390 and 1280: same size
   and weight as the other nav icons.

**Done (2026-12-03).** `Palette` at `size-6` (desktop) and `size-5` (phones),
matching the bell. `Sun` and `Moon` stay imported for the Display options.

## Phase 2: translation engine

New folder `features/translation/` (client-only; nothing here runs on the
server):

```
features/translation/
  constants.ts          LANGUAGES: code, English name, own name (日本語…)
  lib/translator-api.ts the Translator types we use (+ LanguageDetector in phase 4)
  lib/support.ts        isSupported(), availability per language
  lib/text.ts           pure helpers: what to skip, dedupe, batching (tested)
  lib/page-translator.ts  walk, translate, observe, restore
```

1. **`constants.ts`:** `fil`, `ja`, `es`, `zh` (Chinese, Simplified), each
   with its own-language name for the menu. Zod-free.
2. **`lib/text.ts` (unit-tested):** `shouldTranslate(text)` (skip
   whitespace, numbers, URLs, emails, `#hashtags`, single symbols),
   collecting unique strings, and splitting them into batches. Tests in
   `lib/text.test.ts`.
3. **`lib/page-translator.ts`:**
   - Walk text nodes under `document.body` with a `TreeWalker`, skipping
     `script`, `style`, `code`, `pre`, `textarea`, `input`, `select`,
     `[contenteditable]` and anything inside `[translate="no"]`.
   - Change **only `nodeValue`** of existing text nodes. Never wrap, split
     or add nodes: React keeps references to those nodes, and changing the
     structure is what breaks React under Google's widget.
   - Remember each node's original in a `WeakMap`, and cache translations
     per language in a `Map` (the same "Comment" label is translated once).
   - Also translate `aria-label`, `title`, `placeholder` and `alt`, keeping
     the originals the same way.
   - One `MutationObserver` (`childList`, `characterData`, `subtree`) picks
     up new content: client navigation, streamed Suspense content, opened
     dialogs and popovers. When React rewrites a translated node, the new
     value becomes that node's original and is translated again; compare
     against the stored translation so our own writes don't loop.
   - **Hydration:** changing text inside a boundary React hasn't hydrated
     yet causes a mismatch. Start only after the page has hydrated (from an
     effect, then `requestIdleCallback`), and handle observed nodes after an
     idle callback too. Watch the console for recoverable hydration errors
     while testing streamed pages (project page comments, `/profile`).
   - Translate visible content first (nodes in or near the viewport), then
     the rest, so the first screen changes quickly.
   - Set `<html lang>` to the target language while translated (screen
     readers), and back to `en` on restore.
   - `restore()` puts every original back and disconnects the observer.
4. **Bundle:** `page-translator.ts` is loaded with a dynamic `import()` on
   first use, so it adds nothing to first-load JS for visitors who never
   translate.

**Done (2026-12-03).** Notes for later phases:

- **Files:** `constants.ts`, `lib/translator-api.ts` (types plus
  `getTranslatorApi()`, read from `globalThis` instead of a global `.d.ts`),
  `lib/support.ts`, `lib/text.ts` (+ test) and `lib/page-translator.ts`.
  `LanguageDetector` types are left for phase 4.
- **API for phase 3:**
  - `translationAvailability(code)` returns `"unsupported"` or one of the
    four availability values.
  - `getTextTranslator(code, onProgress)` gives a cached
    `(text) => Promise<string>`. Call it from the click when the language
    must be downloaded.
  - `translatePage({ translate, lang })` returns `{ ready, restore }`.
    Import `page-translator.ts` dynamically.
- **One call per string, no batching:** the Translator API takes one
  string per call. Calls run four at a time, nearest the viewport first,
  and repeat strings are served from the cache.
- **Hydration:** a node is translated only once its parent element carries
  React's `__reactFiber$…` property. Anything without one is translated
  after 5 s (it isn't React's).
- **Skipped as well:** `svg`, `kbd` and `template`, plus "6mo", "v3" and
  similar number-and-letter strings. `/admin` is skipped by default.
- **Checked:** the engine was bundled with esbuild and injected into the
  production build in headless Chrome, with a fake translator that wraps
  text in ⟪…⟫. It started at `DOMContentLoaded`, earlier than the real
  button will, on a project page (1280), the home feed (1280) and
  `/profile` (390), including client navigation to `/experiences` and
  `/certificates`:
  - no hydration or console errors;
  - 90–98% of visible text translated, and what was left is meant to be
    skipped;
  - nothing translated twice;
  - nothing translated left after `restore()`, and `lang` back to `en`.

  The real Translator API hasn't run yet (headless Chrome can't download
  models). Phase 3 tests it in desktop Chrome.

- **Phase 4:** names and user-written text (post author, reactors, the
  activity line) are translated for now, as expected until
  `translate="no"` goes on them.

## Phase 3: language button

**Done (2026-12-03).** What was built differs from the steps below in two
places: the navbar button shows from `lg` (1024) up, and below that
(tablets and phones) it is a "Language" row in the ☰ menu; the notice is a
10-second toast with "Show original", and a dot stays on the icon while
translated.

- **Files:** `components/LanguageMenu.tsx` (button, `nav` and `sheet`),
  `components/LanguagePanel.tsx` (list and help, loaded on first open),
  `components/RestoreLanguage.tsx` (in `SiteChrome`), `lib/store.ts` (shared
  state) and `lib/controller.tsx` (apply, show original, restore; loaded on
  demand).
- **Checked** in headless Chrome with a stand-in `Translator`: download
  progress, translating from a real click, re-applying after reload, "Show
  original", the unsupported-browser help, no horizontal overflow at 390,
  768, 1024 and 1280 (signed out), no console errors.
- **Real API:** headless Chrome reports `ja`, `es` and `zh` as
  "downloadable" and `fil` as "unavailable", but never finishes a download
  (the menu stays on "Preparing…"). **Owner:** try it in desktop Chrome.
- **Not checked:** the navbar signed in (bell, "Me", Admin) at 1024 and 1280.

1. **`features/translation/components/LanguageMenu.tsx`**, same two
   variants as `ModeToggle`: a `Languages` icon over "Language" on desktop
   (between Theme and the bell), and an item in `MenuSheet` on phones (the
   phone bar has no room; check at 390 and move it to the bar only if it
   fits without crowding the search box).
2. The menu lists English plus the four languages by their own names
   (`translate="no"` on the names), the current one ticked.
3. On pick:
   - not supported → the menu explains the browser's own Translate
     (Chrome Android, Safari, Firefox steps, as above);
   - `"unavailable"` → that language is greyed out, "Not offered by your
     browser yet";
   - `"downloadable"`/`"downloading"` → show progress in the menu
     ("Downloading Japanese… 40%"), then translate;
   - `"available"` → translate straight away.
4. While translated, a small bar or toast says "Translated to 日本語 by your
   browser · Show original". Picking English does the same as
   "Show original".
5. Save the choice in `localStorage` (`jcm-language`). On the next visit,
   re-apply it automatically only when the model is already `"available"`
   (no click needed then); otherwise wait for a click.
6. **Static shells:** the button renders the same markup on the server and
   the client. Support and availability are read only after a click or in
   an effect (`useIsClient`), never during render.

## Phase 4: what stays as written

1. **`translate="no"`** (respected by our engine and by every browser's
   Translate): the owner's name and the logo, people's names in comments
   and the bell, tech-stack chips, hashtags, code, email addresses and
   links shown as text.
2. **Comments:** mark each comment body `translate="no"`. Under a comment,
   when the Translator API is supported, the page is translated (or the
   visitor's language isn't English), and `LanguageDetector` says the
   comment isn't already in the visitor's language, show "See translation"
   (as LinkedIn does). It translates that one comment in place, with
   "See original" to switch back. Hide the button when unsupported.
3. Leave `/admin` alone (owner only, English); the engine skips it when the
   path starts with `/admin`.

**Done (2026-12-03).**

- **`translate="no"`:** names (profile, post author, comments, reactors,
  activity line, bell, "Me" menu, testimonials, feedback, avatar initials),
  the wordmark and footer brand, tech chips, hashtags, skills lists, email,
  phone, profile URL, link-preview domains, notification quotes, and the
  text of testimonials and feedback (other people's words, like comments).
- **"See translation":** `components/useCommentTranslation.ts` with
  `lib/comment-translator.ts` and the pure `lib/language.ts` (+ test). The
  translation is React state, line by line, so edits and language switches
  drop it. `getTextTranslator` now takes a source language.
- If the language detector isn't downloaded yet, a comment is offered as if
  English; the click downloads it and may then say "Already in your
  language". Testimonials and feedback have no "See translation".
- **Checked** in headless Chrome with stand-in `Translator` and
  `LanguageDetector`: no button for an English reader, comments untouched by
  page translation, translate and "See original", a Spanish browser without
  page translation, nothing offered without the APIs, no console errors.
- **For phase 5:** with long translations the desktop nav labels wrap to two
  lines and crowd the 53px bar (seen with the stand-in, which pads every
  label). Check with real Spanish and fix if it happens.

## Phase 5: privacy, rules and checks

1. **Privacy page:** a short "Translation" item: translation runs in your
   browser's built-in translator; this site sends nothing to a translation
   service; the chosen language is saved on your device. (No new third
   party, so the services list doesn't change.)
2. **Rules:** add "Translation" to `.claude/rules/ui-design.md`: mark names,
   code and user-written text `translate="no"`; never change text-node
   structure for translation; the engine is client-only and lazy-loaded.
3. **Manual test in desktop Chrome:** each language on `/`, a project page
   with comments, `/profile`, `/experiences`, `/certificates`; navigate
   while translated; open a dialog; react and comment while translated (the
   new text should translate); "Show original"; reload with a saved
   language. Check the console for hydration errors.
4. **Firefox or Safari:** the button shows the help text, nothing breaks.
5. `visual-check` at 390 and 1280, light and dark, then `verify`
   (typecheck, lint, test, build and first-load JS: should be unchanged).
6. Update the backlog: move tasks 3 and 4 to "Already built" and archive
   this plan to git history.

## Out of scope

- Translated URLs (`/ja/...`), hreflang and search engines seeing other
  languages: needs the dictionaries approach.
- Translating emails, the chatbot's answers, PDFs (resumes) and images.
- A server-side translation service (MyMemory or other): only if
  non-Chrome visitors turn out to need it.
