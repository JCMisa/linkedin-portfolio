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

## Suggested next tasks

1. **Admin post analytics:** per-project reactions by type, comments,
   replies and shares over time, the most active commenters, and a
   "hidden comments" moderation list in `/admin`. Plan:
   [admin-post-analytics.md](admin-post-analytics.md).
2. **Project page redesign** using the same stats.
3. **Notifications for the owner:** an email (Resend, batched daily) when
   someone comments, replies or reacts, plus an in-app bell for visitors
   when the owner replies to them.
4. **"Most relevant" comment sorting**, ranked by reactions, replies and
   recency.
5. **User headline:** let members set a one-line headline, shown under
   their name in comments.
6. **@mentions with autocomplete** among people in the thread.
7. **Post impressions:** count unique views per post for the analytics.
