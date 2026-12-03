---
trigger: model_decision
description: >-
  Security checklist for auth, authorization, rate limits, Cloudinary uploads,
  CSP/headers, webhooks, and PII. Apply when editing app/api/**, lib/auth.ts,
  lib/env.ts, lib/safe-action.ts, lib/cloudinary.ts, lib/upload-*.ts,
  features/**/actions*, proxy.ts, or next.config.ts.
---

# Security checklist

Apply to any change that touches auth, data access, uploads, webhooks or env.

- **Authorization on the server, every time.** UI checks (`<AdminOnly>`,
  `useCurrentUser().isAdmin`) only hide buttons. Owner = `isOwner(user)` /
  `requireOwner()` (Clerk id from `OWNER_CLERK_USER_ID`); never authorize by
  `users.role`, which is a display label. Actions use `authActionClient`/`adminActionClient`; route
  handlers call `getSessionUser()`/`requireUser()`; pages that need a user
  redirect themselves. `lib/auth.ts` is the single source of truth.
- **Browser-facing user data:** `/api/users` returns `toViewer(user)` only
  (id, name, image, isOwner). Never send emails, Clerk ids or credits.
- **Headers:** `lib/security-headers.ts` applies to every route. When adding
  an iframe or a browser API (camera, location), update the CSP or
  Permissions-Policy there deliberately.
- **Email** (`lib/email.ts`): escape every user-supplied value with
  `escapeHtml` before putting it in HTML, send from server code only, and
  call it with `after()` so a slow or failed send never fails the action.
- **Identity comes from the session**, not from request bodies or query
  params (`ctx.user.id`, never `input.userId`).
- **Input validation:** zod for every action input, API body and dynamic
  route param. Reject, don't coerce, unexpected shapes.
- **Env and secrets:** add new variables to `lib/env.ts` (server vs client
  section). Only `NEXT_PUBLIC_*` values may reach the browser. Never log
  secrets, tokens or full request bodies.
- **Uploads:** browser uploads go straight to Cloudinary with a signature from
  `getUploadSignature` (admin only, folder must be in `UPLOAD_FOLDERS`,
  formats restricted). Replacing an image deletes the old one
  (`deleteReplacedImage`). Never accept arbitrary folders or URLs.
- **Member uploads:** signed-in members may upload ONE kind of file: a
  comment image, only through `getCommentUploadSignature` (folder
  `jcm/comments/`, jpg/png/webp, resize and rate limit fixed on the server).
  Saving a comment re-checks the URL (`parseCommentImage`) and asks
  Cloudinary for the stored file's size and format (`verifyCommentImage`).
  GIFs must pass `parseGif` (GIPHY media hosts only). Never add SVG or
  other formats for members.
- **GIPHY:** the key stays on the server (`/api/gifs`, signed-in only, rate
  limited, cached); the browser never calls GIPHY's API.
- **Remote images:** `next.config.ts` `images.remotePatterns` is an allowlist
  (own Cloudinary cloud, Clerk). Every stored image lives in our Cloudinary
  (the old ImgBB images were moved in Dec 2026). Don't add wildcards.
- **Webhooks:** verify signatures on the raw body (`await req.text()`)
  before parsing; reject on failure with 400.
- **Data exposure:** public APIs return only public fields (no emails, roles
  or credits of other users).
- **Rate-limited endpoints** (AI chat, voice calls, inquiry processing) keep
  their limits and atomic credit spends; don't bypass them for convenience.
- **Third-party calls:** never put personal data (names, emails) in URLs,
  headers or payloads to services that don't need it.
- **Personal data:** a table holding visitor data references `users` with
  `onDelete: "cascade"` (resume counts are the exception: `set null`), the
  visitor can delete their own rows, and `app/(routes)/privacy/page.tsx`
  must stay true: update it whenever what is stored, who sees it, or which
  services receive it changes.
- **Voice calls** are created only by `POST /api/voice/call` (credit spent
  first, time limit set there, site-wide daily cap in
  `features/contact/lib/daily-cap.ts`). Never give the browser a Vapi key or
  let it send an assistant config.
