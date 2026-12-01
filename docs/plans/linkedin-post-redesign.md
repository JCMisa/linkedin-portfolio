# LinkedIn-style project posts: implementation plan

Status: **done**, Phases 1–8 (the signed-in manual checks in the phase notes
are the owner's) (plan written 2026-12-01). Update the checkbox and
the "Notes" line of each phase as it lands, so a fresh session can pick up
from here.

Goal: each project post in the feed (and the comments on `/projects/[id]`)
looks and behaves like a LinkedIn post. That means six reactions, top-3
reaction icons, sharing, a top-of-thread composer with emoji, images and
GIFs, comment rows with likes, replies and a ⋯ menu, threaded replies with
connector lines, and an activity line at the top of the card.

How to start a phase in a new session: _"Read
docs/plans/linkedin-post-redesign.md and do Phase N."_

---

## Where things stand today (so phases don't re-discover it)

- **Post card:** `features/projects/components/ProjectPostCard.tsx` (client).
  - Header shows the "latest commenter" only.
  - Author block uses the project title as the name line.
  - Caption uses `line-clamp-3` with a separate "…more" button.
  - Stats row: like count and comment count.
  - Action bar: Like, Comment, Share, View.
- **Likes:** the `likes` table (`id, userId, projectId, created_at, updated_at`)
  has **no reaction type and no unique (userId, projectId) index**.
  `toggleProjectLike` (`features/projects/actions/likes.ts`) deletes, then
  inserts.
- **Comments:** the `comments` table (`id, content, userId, projectId,
timestamps`) has **no parent (replies), no edit/hide flags and no
  attachments**.
  - Actions: `createComment` and `deleteComment` (author or owner) in
    `features/projects/actions/comments.ts`.
  - Reads: `getProjectCommentsPage` and `getProjectComments` in
    `features/projects/queries.ts`, paged 10 per batch.
  - `useProjectComments` (`features/projects/hooks.ts`) holds the batches.
  - UI is `CreateComment.tsx`, with a "Load more comments" button.
- **Likers dialog:** `features/projects/components/Reactions.tsx` pages
  likers 20 per batch.
- **Share:** `features/projects/lib/share.ts` uses `navigator.share` or
  copies the link.
- **Uploads:** Cloudinary signed uploads are **owner only**
  (`lib/upload-actions.ts`, `UPLOAD_FOLDERS` in `lib/upload-folders.ts`).
- **Feed query:** `getProjectsPage` builds the feed in one SQL query with
  correlated subqueries. New per-post data (top reactions, my reaction,
  latest activity) must follow that pattern, never N+1.
- **Users:** the `users` table has no headline field, only `name`, `image`
  and `role` (display-only).

---

## Decisions this plan makes (change them before starting if you disagree)

1. **Reaction icons.** LinkedIn's own reaction artwork is its trademark and
   copyrighted, so we don't copy it. Instead we use **Microsoft Fluent Emoji
   (MIT licence)**, which look very close:

   | Reaction   | Fluent emoji       |
   | ---------- | ------------------ |
   | Like       | 👍 thumbs up       |
   | Celebrate  | 👏 clapping hands  |
   | Support    | 🫶 heart hands     |
   | Love       | ❤️ red heart       |
   | Insightful | 💡 light bulb      |
   | Funny      | 😆 grinning squint |
   - Get the "Color" or "Flat" SVGs from
     github.com/microsoft/fluentui-emoji.
   - Optimise them and save them as `public/reactions/<type>.svg`. Each is
     about 2–6 KB.
   - Each icon is wrapped in a small round chip with a white or card ring,
     like LinkedIn's stacked icons.
   - Credit the licence in the README.

2. **Reactions live in the existing `likes` table.** We add a `type` column
   instead of a new table, so all old likes become "like" automatically.
   - Code and UI call them "reactions"; the table keeps its name to avoid
     churn.
3. **Replies are one level deep, like LinkedIn.** Replying to a reply
   attaches to the same top-level comment and prefills an `@Name` mention.
4. **The gray line under a commenter's name:**
   - Owner: your `personalInfo` headline, plus an **"Author"** badge.
   - Everyone else: "Member since Mar 2026" from `users.createdAt`.
   - A user-editable headline is a suggested follow-up task, not part of
     this plan.
5. **GIFs come from GIPHY.** It's free, needs no card, and you sign up at
   developers.giphy.com.
   - A new API key starts as a "beta" key, limited to about 100 calls per
     hour. You can apply for a free production key later.
   - Rules: show "Powered by GIPHY" in the picker, and don't re-host the
     GIFs.
   - Alternatives:
     - **Tenor** now runs through Google Cloud. That needs a GCP project,
       and Google is winding the API down, so we skip it.
     - **KLIPY** is a newer free option, but it's less proven.
   - The key stays **server-side**: the browser calls our own
     `/api/gifs?q=` route (rate-limited, cached for a short time), never
     GIPHY directly. We store only the GIF's id and its media URL, and
     check that the URL is on `media*.giphy.com`.
6. **Emoji picker: `frimousse`.** It's tiny, unstyled and the basis of
   shadcn's emoji-picker. It's lazy-loaded with `next/dynamic` and uses
   native emoji (no image sprites). This needs your OK to install.
7. **Comment images:** signed-in users can attach **one image** per comment.
   - It goes into a new `comments` Cloudinary folder through a **separate**
     signature action for signed-in users. It's rate-limited, accepts only
     jpg/png/webp, is capped at 5 MB, and the folder is fixed on the server.
   - The image is deleted when its comment is deleted.
   - The privacy page must be updated.
8. **Hide vs delete:**
   - **Hide** (owner only) keeps the row but shows "This comment was hidden
     by the author" to everyone else. The owner still sees it, greyed, with
     "Unhide".
   - **Delete** (the comment's author or the owner) removes it for good,
     together with its replies, reactions and image.
   - **Edit** is the comment's author only, and shows "(edited)".
9. **Sharing:** a Share popover offers:
   - Copy link.
   - LinkedIn, Facebook, X, WhatsApp, Telegram and Email, via each site's
     public share URL; no SDKs.
   - On phones, "More…" opens the native share sheet, which is where
     **Messenger and Instagram** appear. Instagram has no web share link at
     all, and Messenger's web share needs a Facebook App ID.

   Each share is counted (`project_shares`) so the activity line can say
   "X shared this".

10. **Comment order:** "Most recent" only. "Most relevant" is a suggested
    follow-up.

---

## Phase 1: Data model and migration ☑

**Model: Opus · thinking: high** (schema choices are hard to undo)

Notes: done 2026-12-01 as migration `0015_post_reactions_threads_shares`.
Beyond the list below, the schema also has CHECK constraints: reaction types
and share channels (built from `constants.ts`, so a new type needs a
migration), at most one attachment per comment (image **or** GIF), and
url/id pairs both set or both null. The "not empty" check is `NOT VALID`, so
old rows aren't checked but new ones are. Timestamp columns are
`edited_at`/`hidden_at`. Until Phase 2, `toggleProjectLike` can hit the new
unique index on a double-click race (an error, not a duplicate).

Use the `db-change` skill.

- `likes`:
  - add `type varchar(16) not null default 'like'`;
  - add a **unique index on (userId, projectId)**. The migration first
    deletes duplicates, keeping the newest row;
  - add an index on `(projectId, type)`.
- `comments`:
  - `parentId uuid null references comments(id) on delete cascade` plus an
    index on `(parentId, created_at)`;
  - `imageUrl text null`, `imagePublicId text null`;
  - `gifUrl text null`, `gifId varchar null`;
  - `editedAt timestamp null`, `hiddenAt timestamp null`;
  - index on `(projectId, parentId, created_at)`. Top-level comments are
    the rows where `parentId is null`;
  - `content` stays `not null`, but may be `''` when the comment is only an
    image or a GIF. The schema enforces that at least one of text, image or
    GIF is present.
- New table `comment_reactions`:
  - columns `id, userId → users (cascade), commentId → comments (cascade),
type, created_at`;
  - unique `(userId, commentId)`.
- New table `project_shares`:
  - columns `id, projectId → projects (cascade), userId → users null
(cascade), channel varchar(16), created_at`;
  - index `(projectId, created_at)`.
  - Anonymous shares count toward totals but never appear in the activity
    line.
- `features/projects/constants.ts` gets:
  - `REACTION_TYPES = ["like","celebrate","support","love","insightful","funny"]`;
  - labels and icon paths;
  - `SHARE_CHANNELS`.

  These are zod-free so client code can import them.

- `db/relations.ts`: comment ↔ parent and replies; comment ↔ reactions.
- Review the generated SQL. You run `npm run db:migrate`.

**Done when** typecheck passes, the SQL has been reviewed, and the migration
is handed to you.

---

## Phase 2: Post reactions (backend and UI) ☑

**Model: Sonnet · thinking: high**

Notes: done 2026-12-01. `setProjectReaction` is in
`actions/reactions.ts`; the viewer's state lives in the feed query cache
(`useProjectReaction`), and `lib/reactions.ts` has `ReactionSummary`.
`ReactionButton` and `ReactionIcon`/`ReactionChip` are generic, for Phase 5
to reuse on comments (it may need a small size variant). `sharesCount` is
already in the feed query and stats row, so Phase 3 only records shares. The
project page shows reaction badges in its side list; its own reaction button
is still Phase 8. The Fluent Emoji credit is in the README. Setting,
changing and removing a reaction while signed in still needs a manual check.

**Backend**

- Replace `toggleProjectLike` with `setProjectReaction({ projectId, type | null })`:
  - `null` removes your reaction;
  - otherwise an upsert on `(userId, projectId)` sets the type;
  - returns `{ myReaction, total, top: [{type,count}] (max 3) }`;
  - keeps `enforceLimit("like")` and `updateTag(LIKES_TAG)`.
- `getProjectsPage` and the single-project read gain three correlated
  subqueries:
  - `reactionsCount`;
  - `topReactions`: a json array of the 3 most-used types;
  - `myReaction`, for signed-in viewers only (that part is already
    uncached).
- `getProjectLikesPage` returns `type` per row and accepts an optional
  `type` filter.

**UI**

- New `ReactionButton.tsx`, shown as "Like" in the action bar:
  - **Click** toggles Like, or removes your current reaction. When you've
    reacted, the label and colour show your reaction ("Celebrate", 👏).
  - **Desktop:** hovering for 500 ms opens the reaction bar.
  - **Touch:** a long press of 400 ms opens it.
  - **Keyboard:** Enter toggles Like, Arrow-Up opens the bar, and arrow keys
    move between reactions.
  - The bar is a popover with 6 icons that scale up on hover, each with a
    tooltip label, plus `role="toolbar"` and `aria-label`s.
  - Updates are optimistic and roll back on error.
- Stats row (left): up to 3 overlapping reaction chips, then the total.
  When you've reacted it reads "You and 13 others", like LinkedIn.
  Clicking it opens the reactions dialog.
- Stats row (right): "12 comments · 3 shares".
- `Reactions.tsx` dialog gets tabs: **All · 👍 12 · 👏 3 …**.
  - Each tab is its own paged list (`ListEnd`).
  - Each row's avatar gets a small badge showing that person's reaction.
- Signed-out click: keep the "Sign in to react" toast.

**Done when** all six reactions can be set and changed, the top-3 icons and
the count update right away, the dialog tabs filter correctly, and both are
checked at 390 and 1280 in light and dark.

---

## Phase 3: Sharing ☑

**Model: Sonnet · thinking: medium**

Notes: done 2026-12-01. `ShareMenu` takes `{ project: { id, title },
className }` (reuse it in Phases 7 and 8); its list is lazy-loaded from
`ShareOptions`. `recordShare` is in `actions/shares.ts`, limited to 10 per
10 minutes per hashed IP (`lib/visitor.ts`); over the limit the share works
but isn't counted. Icons come from `react-icons` (LinkedIn's from Font
Awesome, since Simple Icons dropped it). The privacy page already covers
share events, so Phase 4 doesn't need to. No `utm_source`. Recording a share
against the database still needs a manual check.

- `ShareMenu.tsx` (popover on desktop, bottom sheet on phones) contains:
  - **Copy link**, with a ✓ "Link copied" state;
  - LinkedIn (`linkedin.com/sharing/share-offsite/?url=`);
  - Facebook (`facebook.com/sharer/sharer.php?u=`);
  - X (`x.com/intent/post?url=&text=`);
  - WhatsApp (`wa.me/?text=`);
  - Telegram (`t.me/share/url?url=&text=`);
  - Email (`mailto:`);
  - **More…** (native share sheet) where `navigator.share` exists. This is
    where Messenger and Instagram show up.
  - The same brand icons (simple-icons SVGs, CC0) used everywhere; a brand
    colour is allowed here only as icon fill. Note this as an exception in
    `ui-design.md`.
- The link is `/projects/<id>`, so it uses the existing per-project OG
  image.
- Add `?utm_source=<channel>` only if you want it; default is off.
- Recording a share:
  - `recordShare({ projectId, channel })` uses the **public** `actionClient`
    with an IP-based rate limit.
  - It attaches `userId` when the visitor is signed in.
  - It's fire-and-forget: a failure never blocks the share.
  - Then `updateTag(SHARES_TAG)`.
- `sharesCount` is added to the feed query.

**Done when** every channel opens the right URL with the title and link,
copy works, the share count goes up, and it's checked on a phone width.

---

## Phase 4: Comment threads backend ☑

**Model: Opus · thinking: high** (authorization and pagination edge cases)

Notes: done 2026-12-01.

- The rules live in `lib/comment-writes.ts` (server-only, not "use server"),
  taking an `Actor` from the session; `actions/comments.ts` only adds auth,
  rate limits, tags and Cloudinary cleanup. Tested against the real database
  inside a rolled-back transaction (65 checks: permissions, re-pointed
  replies, hidden text, totals, cascades, paging at batch size 1 with tied
  timestamps).
- **Hidden text is readable by the owner and the comment's author**
  (not only the owner), so authors can still edit or delete it. Others get
  `content/imageUrl/gifUrl: null` from SQL. Hidden rows still appear (as
  placeholders) and count in `replyCount`; only "N comments" totals and the
  feed's count leave them out for non-owners.
- Types are in `types.ts`: `ProjectComment`, `ThreadComment`
  (`replyCount`, `lastReply`), `CommentViewer`. Readers: signed-out
  visitors share the cached first batch; signed-in ones get an uncached,
  viewer-aware one. `getProjectsPage` now takes a viewer, not an id.
- Hooks for Phase 5: `useProjectComments` (now also `total`),
  `useCommentReplies(projectId, commentId, enabled)`, `useCreateComment`
  (`{ content, parentId? }`, optimistic; pending ids start with
  `PENDING_COMMENT`), `useEditComment`, `useSetCommentHidden`,
  `useDeleteComment`, `useCommentReaction(projectId, comment)`.
- `CreateComment.tsx` got only the changes needed to keep working (top-level
  comments, hidden placeholder); Phase 5 replaces it.
- **Moved to Phase 6:** `image?`/`gif?` on `createComment` (they need the
  URL checks) and the privacy text about images and GIFs. Hidden comments
  are already on the privacy page.

- **Reads:**
  - `getProjectCommentsPage(projectId, cursor?)` returns **top-level
    comments only**, 10 per batch, newest first. Each comment includes:
    - `replyCount`;
    - the **last 1 reply** (LinkedIn shows the latest reply under a
      comment);
    - `reactionsCount`, `topReactions` and `myReaction`;
    - author `{ id, name, image, isOwner, memberSince }`.
  - `getCommentRepliesPage(commentId, cursor?)`: oldest first, 10 per
    batch, used by "See previous replies".
  - Hidden comments: the content is replaced with `null` plus
    `hidden: true` for everyone except the owner. The filtering happens in
    the query, never only in the UI.
  - Comment totals stay correct: "N comments" counts top-level comments and
    replies, excluding hidden ones for non-owners.
- **Actions** (all `authActionClient`, ownership from `ctx.user`):
  - `createComment({ projectId, parentId?, content, image?, gif? })`. A
    reply's parent must be top level and in the same project; a reply to a
    reply is re-pointed to its top-level comment.
  - `editComment({ commentId, content })`: author only; sets `editedAt`.
  - `setCommentHidden({ commentId, hidden })`: `adminActionClient`.
  - `deleteComment`: cascades to replies and reactions, and deletes the
    Cloudinary images (`after()`).
  - `setCommentReaction({ commentId, type | null })`: rate-limited.
- **API routes:**
  - `GET /api/projects/[id]/comments?cursor=`, which already exists, gets
    the new shape;
  - new `GET /api/comments/[id]/replies?cursor=`.
- `hooks.ts`:
  - `useProjectComments` (top level) and `useCommentReplies(commentId)`.
  - Optimistic insert of your own comment or reply at the top or bottom.
  - Invalidate on edit, hide and delete.

**Done when** each action is checked by hand against the rules (a stranger
can't edit, hide or delete someone else's comment; a hidden comment's text
never reaches a non-owner's JSON), paging is verified with temporary batch
size 1 and then restored, and build passes.

---

## Phase 5: Comment UI (rows, threads, composer) ☑

**Model: Opus · thinking: medium** (the connector lines and states are fiddly)

Notes: done 2026-12-01.

- Components: `CommentsSection` (composer + threads + "See N more
  comments"), `CommentThread` (replies and connector lines), `CommentItem`,
  `CommentComposer`, `ClampedText`; `CommentMenu` and `comment-dialogs`
  load on demand. `CreateComment.tsx` is deleted (Phase 8 needn't).
- Bundle: the feed loads `CommentsSection` with `next/dynamic` when a
  post's comments open; the ⋯ menu shows a plain button until first used.
  Project page +4 KB, home page unchanged.
- `timeAgo` and `formatMonthYear` are in `lib/time.ts` (tested); the post
  card uses `timeAgo` too ("5h" instead of "1d" for new posts).
- The owner's gray line is `personalInfo.industryRole`.
- Mentions: names of people in the thread, or "@" + capitalized words.
- No photo viewer existed, so a comment image opens in a dialog
  (`CommentImage`). Images and GIFs render but can't be posted until
  Phase 6; 😊 · GIF · 🖼 are disabled until then.
- Checked with a temporary preview page of sample threads (deleted) at 390
  and 1280, light and dark, and on real pages signed out. Signed-in
  actions (post, reply, edit, hide, delete, react) still need a manual check.

- **Composer** (`CommentComposer.tsx`), shown **above** the list:
  - Your avatar, then **one container** with a 1px `border-input` border
    and `rounded-3xl` corners (the same border and roundness in both
    states, per the owner's screenshots of 2026-12-01):
    - **Empty:** one line. "Add a comment…" on the left; 😊 · GIF · 🖼 icon
      buttons on the right, inside the same container.
    - **With text:** the container grows. The text area is on top and
      **auto-grows up to about 8 lines**, then scrolls inside with
      `no-scrollbar`. Underneath, still inside the container: 😊 · GIF · 🖼
      on the left and a **Comment** pill (`bg-primary`) on the right, which
      shows only when there's content.
  - **Enter sends; Shift+Enter adds a new line** (owner's choice). On
    touch keyboards Enter adds a new line and the Comment button sends,
    since phones have no Shift+Enter. IME composition (`isComposing`) never
    sends.
  - Until Phase 6, 😊 · GIF · 🖼 are shown but disabled.
  - Signed out: the field shows "Sign in to comment" and links to sign-in.
  - The same component is reused for replies (smaller, prefilled with
    `@Name`) and for editing.
- **Comment row** (`CommentItem.tsx`):
  - Avatar (40px top-level, 32px replies), name (bold) and the **Author**
    badge for you.
  - Gray headline, truncated to one line.
  - Right side: the age ("1d", "3w", "2y", reusing `postAge` moved to
    `lib/time.ts`, rendered with `useNow` so prerender stays safe) and a
    **⋯ menu**:
    - Edit and Delete for the comment's author;
    - Hide/Unhide and Delete for the owner;
    - Copy link to comment (`#comment-<id>`) for everyone.
  - Body: text clamped to 3 lines with an inline "…more". `@Name` mentions
    in `text-primary` font-semibold. Image (click to zoom, reuse the photo
    viewer) and GIF below the text.
  - Footer:
    - reaction button (same hover bar, small) with the count;
    - · Reply button with the reply count;
    - on the right, the small top-reaction chips like screenshot 1.
- **Threads:**
  - Replies are indented under the parent's avatar.
  - A **curved connector**: a vertical line from the parent avatar down, a
    rounded-bottom-left "└" into each reply avatar. It's built with
    borders on absolutely positioned spans (`border-l border-b
rounded-bl-xl`), coloured `border`, so it works in both themes.
  - Collapsed: shows the latest reply plus **"See previous replies"**.
  - Expanded: shows all loaded replies, more loading in batches, and
    **"Collapse replies"** at the bottom with the line ending in it, as in
    screenshot 9.
- **List end:**
  - Top level keeps the button (a deliberate rule) but restyled to
    screenshot 7: a round ⤢ icon plus **"See N more comments"**, aligned
    left.
  - While loading, show **2 comment skeleton rows** like screenshot 10:
    circle, two name bars, three text bars, one footer bar.
  - Add `CommentSkeleton` to `components/shared/skeletons.tsx`.
- **Hidden comment row:** greyed italic "This comment was hidden". The owner
  sees the content at 50% opacity with "Hidden" and Unhide.
- **Accessibility:**
  - each comment is an `<article>` with `aria-labelledby` on the name;
  - replies sit in a `<ul>`;
  - the menu has an `aria-label`;
  - the textarea has a visible label or `aria-label`.

**Done when** the screenshots match in feel at 390 and 1280 in light and
dark: a long comment, image and GIF comments, 0, 1 and many replies,
collapse and expand, edit, hide and delete.

---

## Phase 6: Emoji, image and GIF attachments ☑

**Model: Opus · thinking: high** (uploads and a third-party API: security
rules apply)

Notes: done 2026-12-01.

- **Owner action left: add `GIPHY_API_KEY`** to `.env.local` and Vercel.
  It's optional in `lib/env.ts`; until then the GIF picker says "GIFs
  aren't available right now" (503) and everything else works.
- Checks: `lib/attachments.ts` (`parseCommentImage`, `parseGif`, 21 unit
  tests of spoofed URLs). `verifyCommentImage` also asks Cloudinary's
  Admin API for the stored file's size and format, and deletes a file that
  fails. Comment images are signed with a resize (`c_limit` 2048px) and
  jpg/png/webp only (no SVG).
- Member signature: `getCommentUploadSignature` in `lib/upload-actions.ts`;
  `UPLOAD_FOLDERS` (the owner's list) is unchanged.
- GIPHY results are cached for an hour in a `"use cache"` function
  (`lib/giphy.ts`) to save the key's hourly quota; GIF URLs are stored
  without their query string. Width and height aren't stored (no columns).
- The CSP has no `img-src` directive, so nothing needed adding there.
- frimousse loads its emoji data from jsDelivr (privacy page updated).
- Edit can remove an image or GIF but not add one.
- Known gap: an image uploaded and then removed before posting stays in
  Cloudinary (`jcm/comments/`). The upload rate limit caps it; a cleanup job
  is a possible follow-up.
- Verified with a temporary preview page: emoji inserts at the cursor,
  "Recently used", wrong-type and 6 MB files refused, the server refusing
  an unsigned upload, edit removal. Posting real images and GIFs needs a
  signed-in manual check (and the GIPHY key).

You need to provide:

- Approval to install `frimousse`.
- Create a GIPHY app (developers.giphy.com → Create an App → API, choose
  "SDK/API"), copy its API key, and add it as `GIPHY_API_KEY` in `.env.local`
  and on Vercel.

Then:

- **Emoji:**
  - The 😊 button opens a lazy `EmojiPicker` popover: search, categories,
    recently used kept in `localStorage`, and skin tone.
  - It inserts at the cursor.
  - Styled with tokens, no scroll thumb.
- **GIF:**
  - `lib/env.ts` gets `GIPHY_API_KEY`, server-only.
  - `app/api/gifs/route.ts`:
    - signed-in users only;
    - zod-validated `q` and `offset`;
    - `enforceLimit("gif")`;
    - calls `api.giphy.com/v1/gifs/search` (or `trending` when there's no
      query) with `rating=pg` and `bundle=messaging_non_clips`;
    - returns only `{id, previewUrl, url, width, height}`;
    - `Cache-Control: private, max-age=300`.
  - `GifPicker`: search box, a 2-column masonry grid with infinite scroll
    (`ListEnd`), and "Powered by GIPHY". The chosen GIF shows as a removable
    preview in the composer.
  - The server checks that `gifUrl` matches `^https://media\d*\.giphy\.com/`
    before saving.
  - CSP `img-src` allows `media*.giphy.com` (`lib/security-headers.ts`).
  - GIFs render with a plain `<img loading="lazy">` (animated; skips
    next/image optimisation) using their real width and height.
- **Image:**
  - `UPLOAD_FOLDERS` + `comments`.
  - New `getCommentUploadSignature` (`authActionClient`, folder fixed to
    `comments`, `enforceLimit("commentUpload")`).
  - The client checks type (jpg, png, webp) and size (5 MB or less) and
    shows a preview with ✕ and a progress state. Comment is disabled while
    uploading.
  - The server re-checks that `imageUrl` belongs to our cloud and the
    `jcm/comments/` folder before saving.
  - Edit can remove the image; delete removes it from Cloudinary.
  - `next.config.ts` remotePatterns already allows our cloud.
- `createComment` gains `image?` and `gif?` (deferred from Phase 4), and
  text becomes optional when one is attached (`createCommentSchema` still
  requires it). `removeComment` already returns image URLs to delete.
- `privacy/page.tsx`: comment images (Cloudinary) and GIFs (GIPHY sees
  search terms, never who you are).
- Update `.claude/rules/security.md`: members can now upload, but only
  through `getCommentUploadSignature`.

**Done when** each attachment type posts and renders in the feed and on the
project page, oversized or wrong-type files are refused with a clear
message, a spoofed `imageUrl` or `gifUrl` is rejected by the action, and the
CSP has no console errors.

---

## Phase 7: Post card layout and activity line ☑

**Model: Sonnet · thinking: medium**

Notes: done 2026-12-01.

- `getProjectsPage` returns `activity` (replaces `latestCommenter`, already
  removed, so Phase 8 needn't). It's a correlated scalar subquery over a
  UNION ALL, not a `LATERAL` join; same result, same pattern as the others.
- New: `ActivityLine` (✕ is remembered in `sessionStorage`), `PostMenu`
  (its "Copy link" counts as a share), `lib/post.ts` (verbs, hashtags,
  link domain). `ClampedText` takes `as="div"` and a render function.
- The link preview card shows the live demo, or GitHub when there's none.
- Without an activity line, the owner's edit and delete buttons sit next to
  the ⋯ menu. The "More projects" chevron is gone.
- Blank lines in the description are dropped while the caption is clamped.
- Checked signed out at 390, 768 and 1280, light and dark. The owner's
  buttons still need a signed-in manual check.

- **Activity line** at the top of the card, above a separator, like
  screenshot 11:
  - small avatar, then **"Name likes this"** (or "celebrates", "supports",
    "loves", "finds this insightful", "finds this funny"), or "commented on
    this", "replied to a comment", "shared this";
  - only the single newest event, through one correlated `LATERAL`
    subquery over a UNION of reactions, comments, replies and signed-in
    shares, in `getProjectsPage`;
  - owner events are excluded, since you posting on your own post isn't
    news;
  - no event means no line at all (drop "Be the first to comment");
  - on the right: the admin edit/delete buttons, plus a ✕ that hides the
    line for this session only.
- **Author header**, LinkedIn order:
  - your profile photo (48px) and **your name** (bold, links to `/profile`);
  - your headline (gray, one line);
  - "3d · 🌐";
  - ⋯ on the right, with Open project, Copy link, GitHub and Live demo.
- **Caption:**
  - **project title as the first bold line**, then the description;
  - clamped to 3 lines with an inline "…more" at the end of the last line
    (no separate button row);
  - tech stack as `#hashtags` in `text-primary` under the caption, linking
    to `/projects?q=<tech>`.
- **Links:** GitHub and Live demo become a LinkedIn-style link preview card
  under the image: domain in gray, then title, opening in a new tab. If the
  project has only GitHub, that's the card.
- **Image:** full-bleed (card edge to edge, no rounded inner border), keeps
  its aspect ratio, max height 600 on desktop, clicks through to the
  project.
- **Action bar:** React · Comment · Share. "View" moves into the ⋯ menu,
  since the title and image already link to the project.
  - Icons over labels on phones, as now.
- Update `ProjectCardSkeleton` to the new layout.

**Done when** the feed card reads like a LinkedIn post at 390, 768 and 1280
in light and dark, there's no horizontal overflow, and the first-post image
is still `fetchPriority="high"` (LCP).

---

## Phase 8: Project page alignment, cleanup and verification ☑

**Model: Sonnet · thinking: medium**

Notes: done 2026-12-01.

- The project page's stats row and actions are `ProjectEngagementBar`. It
  stays prerendered; live numbers come from
  `GET /api/projects/[id]/engagement` (`useProjectEngagement`). The feed
  card and the page share `PostStats` and `postActionClass`.
- "Discussion" no longer shows a count (the stats row has it, and it stays
  current).
- The dead code below was already gone, and the cache tags were already right.
- Added: deleting a project or an account now also removes its comment images
  from Cloudinary (the FK cascade only removed the rows). Images orphaned
  before this change are still in `jcm/comments/`.
- First load: `/` 328 KB, `/projects` 321 KB, project page 325 KB gzip;
  emoji, GIF and share pickers are not in it.
- Checked signed out at 390, 768 and 1280. Reacting and sharing from the
  project page while signed in still need a manual check.

- `/projects/[id]` uses the same reaction button, stats row, share menu and
  comment thread. The "Reactions (N)" side list shows reaction badges.
- Remove dead code:
  - the old `toggleProjectLike`;
  - the `latestCommenter` field;
  - the old `CreateComment.tsx` once it has been replaced.
- Cache tags: reactions → `LIKES_TAG`, comments → `COMMENTS_TAG`, shares →
  `SHARES_TAG`. Every action expires each tag it affects. Deleting a user
  or project already cascades.
- `.claude/rules/ui-design.md`: add the reaction, share and comment-thread
  rules, so later pages reuse the components.
- README: features list, Fluent Emoji licence, GIPHY attribution.
- Run the `verify` skill (typecheck, lint, prettier, build, bundle size).
  The emoji and GIF pickers must not be in the first-load JS.
- Run `visual-check` on `/`, `/projects/<id>` and `/projects`.

---

## Suggested next tasks (after this plan)

1. **Admin post analytics:** per-project reactions by type, comments,
   replies and shares over time, the most active commenters, and a
   "hidden comments" moderation list in `/admin`. Use the `dataviz` skill
   for the charts.
2. **Project page redesign** using the same stats (the "later on" you
   mentioned).
3. **Notifications for you:** an email (Resend, batched daily) when someone
   comments, replies or reacts, plus an in-app bell for visitors when you
   reply to them.
4. **"Most relevant" comment sorting**, ranked by reactions, replies and
   recency.
5. **User headline:** let members set a one-line headline, shown under
   their name in comments.
6. **@mentions with autocomplete** among people in the thread.
7. **Post impressions:** count unique views per post for the analytics.
