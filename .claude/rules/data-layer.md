---
paths:
  - "features/**/*.ts"
  - "features/**/actions/**"
  - "lib/**/*.ts"
  - "db/**/*.ts"
  - "app/api/**/*.ts"
---

# Data layer: reads, writes, validation

## Shape of a feature

| File                          | Runs on | Rules                                                                                                                  |
| ----------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------- |
| `schemas.ts`                  | both    | zod 4 schemas + inferred types. Shared by actions and react-hook-form (`zodResolver`).                                 |
| `constants.ts`                | both    | Plain values (enums, labels). **Client code imports values from here, not from `schemas.ts`**, which would bundle zod. |
| `queries.ts`                  | server  | Starts with `import "server-only"`. Drizzle reads only.                                                                |
| `actions.ts` / `actions/*.ts` | server  | `"use server"`. Every export is a next-safe-action action.                                                             |
| `hooks.ts`                    | client  | TanStack Query hooks that call `app/api/*` routes via `lib/fetch-json.ts`.                                             |

## Writes (server actions)

```ts
export const updateThing = adminActionClient
  .inputSchema(thingSchema)
  .action(async ({ parsedInput, ctx }) => {
    await db
      .update(Things)
      .set(parsedInput)
      .where(eq(Things.id, parsedInput.id));
    updateTag(THING_TAG); // invalidate cached reads
    return { id: parsedInput.id };
  });
```

- Pick the client by who may call it: `actionClient` (public), `authActionClient`
  (signed in, `ctx.user`), `adminActionClient` (the owner only:
  `OWNER_CLERK_USER_ID`). Abuse-prone user actions call
  `enforceLimit(name, user.userId, "…")` from `lib/rate-limit.ts` first.
- Ownership checks use `ctx.user`, never an id from the input.
- Throw `ActionError` (`lib/errors.ts`) for messages the user should see;
  anything else becomes a generic error (details are logged server-side).
- In forms, apply results with `applyActionResult(form, result)`
  (`lib/form-errors.ts`) so server field errors land on the right inputs.

## Reads

- Server components call `queries.ts` directly.
- Shared (not per-user) reads are cached functions:

  ```ts
  export async function getThings() {
    "use cache";
    cacheTag(THINGS_TAG); // plus a per-row tag when useful: thingTag(id)
    cacheLife("hours");
    return db.select().from(Things);
  }
  ```

  Tags live next to the queries (`PROJECTS_TAG`, `projectTag(id)`,
  `LIKES_TAG`, `COMMENTS_TAG`, `USERS_TAG`, `CERTIFICATES_TAG`,
  `PERSONAL_INFO_TAG`, `FEEDBACK_TAG`, `RESUMES_TAG`). A read that joins users also tags `USERS_TAG`. The
  tags propagate to every prerendered page that used the read.

- Invalidate with `updateTag(tag)` in server actions, or
  `revalidateTag(tag, "max")` in route handlers (webhooks). Expire every tag
  the change affects, including FK cascades (deleting a project or user also
  removes its likes and comments). Don't use `revalidatePath("/", "layout")`.
- Plain `"use cache"`, not `"use cache: remote"`: the results end up in
  prerendered pages that Vercel stores, and Neon is in the same region, so a
  remote cache would add cost without a real gain.
- Never cache per-user data or anything that reads `cookies()`/`headers()`
  (`getSessionUser`, `getProjectsPage` with "liked by me"); render it inside
  `<Suspense>` instead. Uncached reads elsewhere also need `<Suspense>` or
  the page loses its static shell.
- Avoid N+1: the feed uses one SQL query with correlated subqueries
  (`getProjectsPage`); follow that pattern for counts/flags per row.
- Client reads go through `app/api/*` route handlers + TanStack Query. Pass
  server-rendered data as `initialData` only when the query key matches what
  the server fetched and the component streams at request time
  (`useProjectsFeed`). On prerendered pages a query holding data reads
  `Date.now()` in render and fails the prerender: return
  `query.data ?? serverData` instead (`useProjectComments`).
- URL-driven filters use nuqs (`features/projects/use-project-filters.ts`).

## Database (Drizzle + Neon)

- Schema in `db/schema.ts`, relations in `db/relations.ts`, columns camelCase.
- Change flow: edit schema → `npm run db:generate` → review the SQL in
  `db/migrations/` → the owner runs `npm run db:migrate`. Never edit an
  applied migration; never run migrate/push yourself.
- Validate route params before querying (e.g. `z.uuid()` for project ids) and
  `notFound()` on invalid/missing rows.

## Notifications and activity

- **Read from the rows, don't copy them.** There is no notifications table:
  deleting a comment, reaction or account removes its entry by itself. A new
  kind of event means another source in the query, not a write somewhere else.
- The activity feed is one paged `union all`
  (`features/admin/activity-queries.ts`), shared by `/admin/activity` and the
  owner's bell. Kinds and filters are in `features/admin/constants.ts`, row
  words and links in `features/admin/activity.ts`. A new source needs an index
  on its time column.
- The bell is `features/notifications/`: the owner gets that feed, everyone
  else the owner's visible replies to them (`comments.replyToId`, else the
  top-level comment's author). "Unread" is newer than
  `users.notificationsSeenAt`.
- Link to a comment as `/projects/[id]?comment=<id>`
  (`ProjectDiscussion` opens its thread).

## Route handlers (`app/api`)

- Validate the body/query with zod; return `{ error }` with a proper status.
- Check the session in the handler (`getSessionUser()` / `auth()`):
  `proxy.ts` has no path rules, so the handler is the only gate.
- Never return other users' emails or private fields.
