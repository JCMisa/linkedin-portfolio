---
name: verify
description: Run this repo's full quality gate before calling any code change done - typecheck, lint, Prettier, production build, and (for client-side changes) a first-load JavaScript size check. Use after finishing a feature, fix, refactor or dependency change, or when asked to "verify", "check everything" or "make sure it builds".
---

# Verify a change

Run in order and stop at the first failure; fix the cause, then re-run from
the failed step. Report real output; never claim a step passed without
running it.

1. `npm run typecheck`
2. `npm run lint` (must be 0 errors and 0 warnings)
3. `npm run format:check` (if it fails: `npm run format`, then re-check)
4. `npm test` (Vitest; database tests run against `.env.local`'s database
   inside rolled-back transactions, so they never leave rows behind)
5. `npm run build` (watch for new warnings, not just errors)

## Bundle check

Do this for any change under `components/`, `features/**/components`,
`hooks/`, client-imported `lib/` files, or new dependencies.

Start the production server from the fresh build, then measure the routes
the change can affect:

```bash
npx next start -p 3123            # run in the background
node .claude/skills/verify/scripts/first-load-js.mjs . http://localhost:3123 / /projects /profile /certificates /contact
```

The script sums the gzip size of every JS file a route's HTML loads.
Reference numbers (2026-12-03, after the language button): `/` ≈ 340 KB,
`/projects` ≈ 332 KB, `/profile` ≈ 336 KB, `/certificates` ≈ 319 KB,
`/contact` ≈ 367 KB, `/sign-in` ≈ 298 KB. The notification bell and the
"Me" menu load only for signed-in people, so they aren't in these. Anything
`app/error.tsx` or `app/not-found.tsx` imports ships with every page. Admin code must stay out of these: the admin pages are
server-rendered, and only their few client components (buttons, the chart)
ship JavaScript, which public pages never load.

A jump of more than ~5 KB on a route needs an explanation. Common causes:

- A client file value-imports from a `schemas.ts` → zod lands in the bundle.
  Move the value to a zod-free `constants.ts`.
- A heavy library imported eagerly → load it with `next/dynamic` (see each
  feature's `admin-dialogs.tsx`).

On Windows Git Bash, prefix commands that take `/route` arguments with
`MSYS_NO_PATHCONV=1` so paths aren't rewritten.

## Finish

Summarize what ran and the results. For UI changes, also run the
`visual-check` skill.
