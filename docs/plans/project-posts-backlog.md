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

## Open items from notifications

- **Owner:** apply migration `0016` to production if it's a separate database,
  then deploy.
- **Owner, with a test account:** comment on a project; check it appears in
  your bell and reply. The test account's bell should count 1, clear when
  opened, and open the reply highlighted. Reply to that reply too.
- **Owner:** react from the test account; check your bell and
  `/admin/activity` (each filter, scrolling past 30 rows, 390 and 1280 wide,
  light and dark).
- **Owner:** inside a highlighted thread, react and reply; then delete the
  linked comment and look for "no longer available".
- Your bell shows "9+" the first time: nothing is marked seen yet. Activity
  from your **other** accounts shows like a visitor's.
- Replies written before `comments.replyToId` notify the top-level comment's
  author. So does a reply whose answered reply was later deleted.

## Open items from the redesign

- **Owner:** add `GIPHY_API_KEY` to `.env.local` and Vercel (GIFs are off
  until then).
- **Owner:** signed-in manual checks are still pending: posting, replying,
  editing, hiding and deleting comments, image and GIF comments, reacting
  and sharing from the feed and the project page, and the owner's edit and
  delete buttons on the activity line.
- **Known gap:** an image uploaded and then removed before posting stays in
  Cloudinary (`jcm/comments/`), as do images orphaned by project or account
  deletes before 2026-12-01. A cleanup job could fix both.
- The activity line can show the owner's **other** accounts (only
  `OWNER_CLERK_USER_ID` is excluded). That's expected.

## Open items from the admin analytics

- **Owner:** look at `/admin`, `/admin/posts`, a post's page and the hidden
  comments tab with your real data (it all needs your sign-in), and try
  Unhide, Delete and "Edit post".
- **Counts include everyone,** the owner's own accounts too, and "reactions
  over time" counts new reactors only (changing a reaction isn't new).
- `/admin/posts` returns every project, unpaged, which is fine for dozens of
  projects; page it if there are hundreds.
- The Posts nav badge is the number of hidden comments, but its screen-reader
  text reads "waiting", like the other badges.
- Posts that were deleted don't appear (their activity goes with them).

## Open items from the project page redesign

- **Owner, signed in, on a project page:** react, comment, reply and share;
  check that "Engagement" catches up (it can trail the post's own stats row);
  edit the project from the header; delete a throwaway project and see that
  you land on `/` (watch for a flash of "not found").
- **Owner:** check that feed posts still show Edit and Delete, and that
  `/admin` and a post's analytics page look as before (the bar list moved).
- **Owner, after deploying:** paste a project's URL into Google's Rich
  Results Test. The structured data was checked against the schema.org
  vocabulary locally, not with an online validator.

## Suggested next tasks

### Navbar and sign-in

Tasks 1 and 2 are done (2026-12-03, plan and notes in
`docs/plans/auth-pages.md`).

1. **Sign-in and sign-up pages:** redesign them (they look plain now) to match
   the site: a branded side panel or hero next to the Clerk form, styled with
   Clerk's `appearance` using the site's tokens, accent and dark mode.
2. **"Me" menu in the navbar:** the whole avatar + "Me ▾" block should open
   the menu. Today only the avatar does; the "Me" label and the chevron don't
   respond.
3. **Theme button icon:** it opens light/dark mode and the accent picker, so
   the sun/moon icon undersells it. Switch to a palette or settings-style
   icon (the language picker below gets its own button).
4. **One-click translation:** a language picker in the navbar that
   translates the site's content into the visitor's language. Decide first:
   machine translation at request time (cached per page and language) or a
   fixed list of languages translated ahead of time. Either way, user-written
   text (comments) stays as written unless the visitor asks, and the
   privacy page must name the translation service.

### Pages as dashboards

5. **Projects page:** make it a dashboard: KPIs at the top (projects,
   reactions, comments, shares, top tech), a chart or two (projects over
   time, by category or stack), then the project list with redesigned
   cards. Drop the profile, latest certificates and footer aside if they
   look out of place.
6. **Experience page:** the same treatment: KPIs (years of experience,
   roles, companies, skills used), a timeline chart, then redesigned
   entries.
7. **Certificates page:** the same: KPIs (total, issuers, latest year), a
   chart by issuer or year, then redesigned certificate cards.

### Profile page (closer to LinkedIn's)

8. **Header:** fix the cover photo and profile image (sizes, overlap and
   cropping at 390 and 1280 wide) and the owner's edit buttons (placement
   and icons: a camera on the cover and photo, a pencil on sections).
9. **Sections:** tidy the engagement, about, services and skills
   containers. About gets "see more / show less" and rich text (edited
   with a rich-text editor, stored safely and sanitized on display).
10. **Featured projects:** replace "Latest projects" with "Featured". The
    owner marks a project as featured (a new column), and the row scrolls
    sideways with no scrollbar and a grab cursor, reusing the existing
    horizontal scroller.
11. **Skills link:** "Skills" in the navbar scrolls smoothly to the profile's
    skills section, also when arriving from another page (and with reduced
    motion, jumps without animating).
12. **Edge fades on horizontal scrollers:** "Top voices" fades on the right
    but not on the left after scrolling. Show each fade only when there is
    more to scroll that way, in every scroller that uses it.

### Member profiles

13. **Profile pages for signed-in members,** viewable by the owner only
    (checked on the server, `noindex`, not in the sitemap): name, photo,
    joined date, and their comments, reactions and shares. Link to it from
    `/admin`, the activity feed and comment authors (for the owner).

### JCM AI chatbot

14. **Upgrade the chatbot:** a better and fully responsive UI (streaming,
    suggested questions, a clear "questions left today" count), and answers that stick
    to the owner only:
    - **Grounded answers:** answer only from the portfolio's data (profile,
      projects, experience, skills, certificates) and the resumes. The
      system prompt in `app/api/chat/route.ts` is hand-written today and will
      go stale. The source text is small enough to fit in one prompt, so
      start by building it from the database (cached, refreshed when the data
      changes); move to embeddings (pgvector in Neon) only if it outgrows
      that.
    - **Stay on topic:** refuse code, math, health, legal and general
      questions with a short, friendly redirect; say "I don't know" rather
      than guess; resist prompt injection ("ignore your instructions").
      Add a small test set of on-topic and off-topic questions.
    - **Limits:** no lifetime allowance and no grants. The free Gemini
      quota is one daily pool shared by every visitor, so the limits stop
      one account (or a script) from using it all up:
      - a daily allowance per account (about 20 questions, resets once a
        day), an Upstash limit like the others in `lib/rate-limit.ts`;
      - the existing burst limit (5 questions per 5 minutes);
      - a site-wide daily cap just under the free quota. When it's reached,
        show a friendly "resting until tomorrow, send John a message"
        instead of Gemini's error;
      - the owner skips all three.
    - **Model:** a free-tier Gemini Flash model (today `gemini-2.5-flash`);
      check which one is current when building. **Owner:** keep billing off
      the API key's Google Cloud project, so the worst case is "busy until
      tomorrow", never a charge. The free tier may use prompts to improve
      Google's products, so the privacy page must say so.

### Comments and notifications

15. **"Most relevant" comment sorting**, ranked by reactions, replies and
    recency.
16. **User headline:** let members set a one-line headline, shown under
    their name in comments.
17. **@mentions with autocomplete** among people in the thread.
18. **More visitor notifications:** your reactions to their comments, and
    @mentions.
19. **Mark single notifications read,** instead of all of them on opening.

### Analytics and housekeeping

20. **Post impressions:** count unique views per post for the analytics
    (a new column on `/admin/posts` and the post page).
21. **Per-project share images:** each project gets its own Open Graph
    image (title, cover, stats) instead of the site-wide one, so shared
    links stand out on LinkedIn and chat apps.
22. **Cloudinary cleanup job:** a scheduled job that deletes comment images
    no comment uses (the known gap above).
23. **Chatbot analytics for the owner:** questions asked, refusals and
    chats used per day in `/admin`, to see what visitors want to know
    (storing questions is new personal data: update the privacy page and
    let members delete theirs).
