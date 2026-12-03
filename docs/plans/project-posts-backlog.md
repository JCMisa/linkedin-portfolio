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

1. **Email notifications** for replies, once a domain is verified in Resend.
2. **"Most relevant" comment sorting**, ranked by reactions, replies and
   recency.
3. **User headline:** let members set a one-line headline, shown under
   their name in comments.
4. **@mentions with autocomplete** among people in the thread.
5. **Post impressions:** count unique views per post for the analytics
   (a new column on `/admin/posts` and the post page).
6. **More visitor notifications:** your reactions to their comments, and
   @mentions.
7. **Mark single notifications read,** instead of all of them on opening.
