# JCM: a LinkedIn-style portfolio

The portfolio of **John Carlo Misa**, built to look and feel like LinkedIn: a
project feed with reactions and comments, a profile with experience, skills and
testimonials, certificates, a contact page, an AI chatbot and a voice
assistant.

**Live:** [jcm-portfolio.vercel.app](https://jcm-portfolio.vercel.app)

![JCM portfolio preview](https://jcm-portfolio.vercel.app/opengraph-image)

## Features

- **Project feed** of LinkedIn-style posts with an activity line ("Name likes
  this"), infinite scroll, and search and category filters that live in the
  URL, so filtered views are shareable
- **Six reactions** with a hover or long-press picker, the top three shown on
  each post and a "who reacted" dialog
- **Comment threads** with one level of replies, reactions, edit, delete and
  owner-only hide; emoji, one image or a GIF per comment
- **Sharing** to the usual networks, copy link or the phone's share sheet,
  with a share count
- **Project pages** that open a post with its comments, public engagement
  numbers (reactions by type, comments, replies, shares), more projects and
  structured data for search engines
- **Profile, experience timeline and certificates**, editable in place by the
  owner through validated forms with direct image uploads
- **Visitor feedback** with a star rating, published only after the owner
  approves it; visitors can edit or delete their own
- **Resumes** managed by the owner (uploaded PDF or link, one marked
  default). Visitors view PDFs in an in-site viewer (EmbedPDF) and download
  them; views and downloads are counted per resume, ignoring bots and repeat
  clicks (the IP is only used as a short-lived hash)
- **Contact messages** from signed-in visitors: saved with a topic and a
  status the sender can follow, emailed to the owner (Resend) with "Reply"
  going straight to the sender
- **AI chatbot** (Gemini) that answers questions about John's work, rate
  limited per user
- **Voice assistant** (Vapi) that takes an inquiry by voice and extracts the
  details with Gemini for the visitor to check. Calls are created on the
  server (90-second cap, 3 per account that the owner can top up, and 10 a
  day across all visitors)
- **Owner dashboard** (`/admin`): overview charts, feedback moderation, one
  inbox for messages and voice calls, members and comment clean-up
- **Notifications:** a navbar bell for signed-in people. Visitors see the
  owner's replies to them; the owner sees what visitors did, with the full,
  filterable list in `/admin/activity`. Comment links open that thread with
  the comment highlighted
- **Post analytics** (`/admin/posts`): every project's reactions, comments,
  replies and shares for the last 7, 30 or 90 days against the period before,
  a page per post (daily chart, reactions by type, shares by channel, most
  active people) and a list of hidden comments to unhide or delete
- **Privacy:** a plain-language `/privacy` page; visitors can delete their
  own messages, calls, comments and feedback, and deleting an account removes
  all of them
- **LinkedIn look** in light and dark mode, plus a visitor-selectable theme
  color (six accessible accents, remembered per device)
- **Fast and findable:** skeleton loading on every route, per-page metadata,
  generated Open Graph images, sitemap, robots, JSON-LD and semantic HTML

## Tech stack

| Area         | Tools                                                      |
| ------------ | ---------------------------------------------------------- |
| Framework    | Next.js 16 (App Router, Turbopack), React 19, TypeScript 6 |
| UI           | Tailwind CSS v4, shadcn/ui (Radix), lucide icons, motion   |
| Auth         | Clerk (+ webhook that syncs users to the database)         |
| Data         | Neon Postgres, Drizzle ORM                                 |
| Server logic | next-safe-action server actions, zod 4 validation          |
| Client data  | TanStack Query 5, react-hook-form, nuqs (URL state)        |
| Media        | Cloudinary (signed, direct-from-browser uploads)           |
| AI           | AI SDK 7 with Google Gemini, Vapi voice                    |
| Rate limits  | Upstash Redis + `@upstash/ratelimit`                       |
| Email        | Resend (owner notifications)                               |
| Hosting      | Vercel (functions in Singapore, `sin1`), Node.js 24        |

## Getting started

### Prerequisites

- **Node.js 24** (`node -v`; the version is pinned in `package.json`)
- Free accounts on [Neon](https://neon.tech), [Clerk](https://clerk.com),
  [Cloudinary](https://cloudinary.com),
  [Google AI Studio](https://aistudio.google.com) and [Vapi](https://vapi.ai)

### 1. Install

```bash
npm install
```

### 2. Environment variables

Create `.env.local` in the project root. Every variable is validated at
build time by [`lib/env.ts`](lib/env.ts), so a missing or malformed value
fails the build with a clear message.

```env
# Site: public URL, used for canonical links, sitemap and share images
NEXT_PUBLIC_SITE_URL=http://localhost:3000

# Neon: Console > project > Connection details (pooled connection string)
DATABASE_URL=

# Clerk: Dashboard > API keys
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
# Clerk: Dashboard > Webhooks > endpoint <site>/api/webhooks/clerk
# (events user.created, user.updated, user.deleted) > Signing secret
CLERK_WEBHOOK_SECRET=
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL=/
NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL=/

# Google AI Studio: Get API key
GOOGLE_GENERATIVE_AI_API_KEY=

# Cloudinary: Console > Settings > API Keys
NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
# Optional, also read by the Cloudinary SDK: cloudinary://<key>:<secret>@<cloud>
CLOUDINARY_URL=

# Vapi: Dashboard > API Keys > Private key, and Organization ID (a UUID,
# under org settings). Server only: calls are created by /api/voice/call with
# the 90-second cap, so no Vapi key ships to the browser.
VAPI_PRIVATE_API_KEY=
VAPI_ORG_ID=

# Optional. GIPHY: developers.giphy.com > Create an App > API. Server only
# (/api/gifs). Without it, comments work but the GIF picker is unavailable.
GIPHY_API_KEY=

# Upstash: console.upstash.com > Redis database (same region as the
# functions and Neon) > REST API section (use the regular, not read-only, token)
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=

# Owner: Clerk Dashboard > Users > your account > User ID (starts with user_)
OWNER_CLERK_USER_ID=

# Resend (email notifications): resend.com > API Keys (Sending access).
# Without a verified domain, Resend only delivers to the account's own
# address, so OWNER_NOTIFY_EMAIL must be the email you signed up with.
RESEND_API_KEY=
OWNER_NOTIFY_EMAIL=
```

Only `NEXT_PUBLIC_*` values reach the browser. Never commit `.env.local`.

### 3. Database

```bash
npm run db:migrate   # applies db/migrations to your Neon database
```

Account deletion relies on two settings: the Clerk webhook must include
`user.deleted`, and Clerk > User & authentication must allow users to delete
their accounts.

### 4. Run

```bash
npm run dev          # http://localhost:3000
```

To receive Clerk webhooks locally, expose the dev server with a tunnel
(e.g. ngrok) and point the Clerk webhook endpoint at
`<tunnel-url>/api/webhooks/clerk`.

### Owner access

Exactly one account can manage content: the one whose Clerk user id is in
`OWNER_CLERK_USER_ID`. Every content action checks it on the server, so
editing the database can't grant management rights. The `users.role` column
is only a display label (e.g. "Admin" next to your name).

## Scripts

| Command                           | What it does                           |
| --------------------------------- | -------------------------------------- |
| `npm run dev`                     | Dev server with Turbopack              |
| `npm run build` / `npm start`     | Production build / serve it            |
| `npm run typecheck`               | `tsc --noEmit`                         |
| `npm run lint` / `lint:fix`       | ESLint (flat config)                   |
| `npm run format` / `format:check` | Prettier (with Tailwind class sorting) |
| `npm run db:generate`             | Create a migration from `db/schema.ts` |
| `npm run db:migrate`              | Apply migrations                       |
| `npm run db:studio`               | Browse the database                    |

## Project structure

```
app/                Routes only: pages, layouts, loading/error states, metadata,
                    API route handlers, sitemap/robots/manifest, OG images
features/<domain>/  projects, certificates, profile, contact, chatbot, users,
                    feedback, resumes, concerns,
                    notifications, admin
  schemas.ts          zod schemas shared by server actions and forms
  queries.ts          server-only database reads
  actions.ts          server actions (mutations)
  hooks.ts            TanStack Query hooks for client-side reads
  components/         the feature's UI
components/         shadcn primitives (ui/) and shared layout, form and state
                    components
lib/                env, auth, safe-action clients, SEO, theme color, uploads
db/                 Drizzle client, schema, relations, migrations
proxy.ts            Clerk middleware (session only; no path-based rules)
```

## How it works

- **Static pages:** with Cache Components, every page (including each
  project page, via `generateStaticParams`) is prerendered from cached data.
  Only per-visitor parts (the feed's "my reaction", the voice assistant) stream
  in behind `<Suspense>`. Admin controls check the role on the client, so
  public pages never read the session.
- **Reads** happen in server components through each feature's
  `queries.ts`: `"use cache"` functions tagged by what they contain
  (projects, likes, comments, users, certificates, profile). A mutation
  expires only its tags, and just the pages that used them are regenerated. The feed loads in a single SQL query (counts
  and "my reaction" included) and continues on the client with TanStack Query.
- **Writes** are next-safe-action server actions. Every one runs through a
  public, signed-in or admin client that checks the session on the server,
  validates input with zod and only exposes intentional error messages.
- **Uploads** go straight from the browser to Cloudinary with a short-lived
  signature from a server action, so files never pass through the server and
  the API secret never reaches the client. Only the owner gets one, except
  that signed-in members may upload a comment image (folder, formats and size
  fixed on the server). Replaced and deleted images are removed.
- **Auth:** Clerk handles sign-in; a signed webhook keeps the `users` table
  in sync. The site is public by default. Authorization is resource-based:
  the voice assistant, the AI endpoints and every server action check the
  session themselves (`proxy.ts` only runs Clerk, no path rules).
- **Security headers:** every response sends a CSP (no framing, no plugins,
  no `<base>` hijacking), HSTS, `nosniff`, a strict referrer policy and a
  permissions policy that allows the microphone only on this site
  (`lib/security-headers.ts`).
- **Rate limits:** the AI chat (5 per 5 minutes), starting voice calls and
  saving them (3 per 10 minutes each, on top of call credits), comments (10
  per 10 minutes) and reactions (30 per minute) use per-user sliding windows
  in Upstash Redis, so limits hold across every serverless instance. If Redis
  is unreachable, requests are allowed after 1 second and the failure is
  logged.
- **Regions:** Vercel functions, Neon and Upstash all run in Singapore
  (`ap-southeast-1`); keep them together, since each page makes several
  database calls.
- **Design system:** colors are semantic tokens defined once in
  `app/globals.css` for light and dark mode. The brand accent comes from a
  single variable, which is what makes the theme color picker possible.

## Deployment (Vercel)

1. Import the repository and add the environment variables above, with
   `NEXT_PUBLIC_SITE_URL` set to the production URL.
2. Project Settings > Build and Deployment > **Node.js Version: 24.x**
   (it must match `engines.node`), and Settings > Functions > **Function
   Region: Singapore (`sin1`)**, next to the database.
3. Point the Clerk webhook at `https://<your-domain>/api/webhooks/clerk`.

## Working on this repo with Claude Code

[`CLAUDE.md`](CLAUDE.md) holds the conventions and known pitfalls.
`.claude/rules/` adds guidance for UI, the data layer, routes/SEO and
security when matching files are edited, and `.claude/skills/` has
step-by-step workflows (`verify`, `visual-check`, `add-page`,
`server-action`, `db-change`, `upgrade-deps`, `commit-message`).
`.claude/settings.json` auto-formats edits with Prettier and blocks git
writes, forced installs and reading `.env` files.

## Credits

- Reaction icons: [Fluent Emoji](https://github.com/microsoft/fluentui-emoji)
  by Microsoft (MIT licence), in `public/reactions/`.
- GIFs: Powered by [GIPHY](https://giphy.com) (shown in the GIF picker, as
  GIPHY's API terms require). Set `GIPHY_API_KEY` to turn GIFs on.
- Emoji picker: [Frimousse](https://frimousse.liveblocks.io) (MIT) with
  emoji data from [Emojibase](https://emojibase.dev).

## Roadmap

- **ESLint 10 and TypeScript 7:** upgrade when `eslint-config-next`'s plugins
  and `typescript-eslint` support them (held back to avoid forced installs).
