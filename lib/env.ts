import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

/**
 * Typed, validated environment variables. Import `env` instead of reading
 * `process.env` directly. Validation runs at build time (see next.config.ts)
 * and on server start; set SKIP_ENV_VALIDATION=1 to bypass (e.g. in CI lint).
 *
 * Keep this file free of "@/..." imports — next.config.ts loads it directly.
 */

/** Absolute URL without a trailing slash. */
const baseUrl = z.url().transform((url) => url.replace(/\/+$/, ""));

const routePath = z.string().startsWith("/");

export const env = createEnv({
  server: {
    DATABASE_URL: z.url(),
    CLERK_SECRET_KEY: z.string().min(1),
    CLERK_WEBHOOK_SECRET: z.string().startsWith("whsec_"),
    GOOGLE_GENERATIVE_AI_API_KEY: z.string().min(1),
    CLOUDINARY_API_KEY: z.string().min(1),
    CLOUDINARY_API_SECRET: z.string().min(1),
    // Read implicitly by the Cloudinary SDK; optional because the three
    // explicit Cloudinary keys above are what the app configures with.
    CLOUDINARY_URL: z.string().startsWith("cloudinary://").optional(),
    // The portfolio owner's Clerk user id (Clerk dashboard > Users > you).
    // The only account that can manage content (lib/auth.ts requireOwner).
    OWNER_CLERK_USER_ID: z.string().startsWith("user_"),
    // Resend (lib/email.ts): owner notifications. Until a domain is verified
    // in Resend, mail can only go to the Resend account's own address.
    RESEND_API_KEY: z.string().startsWith("re_"),
    OWNER_NOTIFY_EMAIL: z.email(),
    // Shared rate-limit store (lib/rate-limit.ts)
    UPSTASH_REDIS_REST_URL: z.url(),
    UPSTASH_REDIS_REST_TOKEN: z.string().min(1),
    // Vapi voice assistant (features/contact/lib/vapi-server.ts). Calls are
    // created on the server, so no Vapi key ever reaches the browser.
    VAPI_PRIVATE_API_KEY: z.string().min(1),
    VAPI_ORG_ID: z.uuid(),
    // GIPHY (features/projects/lib/giphy.ts): GIF search for comments,
    // called from our server only. Without it, the GIF picker says GIFs
    // aren't available and everything else works.
    GIPHY_API_KEY: z.string().min(1).optional(),
    // GitHub GraphQL (features/profile/lib/github-contributions.ts): public
    // contribution calendar for the profile header backdrop. Optional so
    // builds/local dev without a token simply omit the backdrop.
    GITHUB_TOKEN: z.string().min(1).optional(),
  },
  client: {
    NEXT_PUBLIC_SITE_URL: baseUrl.default("https://jcm-portfolio.vercel.app"),
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string().startsWith("pk_"),
    NEXT_PUBLIC_CLERK_SIGN_IN_URL: routePath,
    NEXT_PUBLIC_CLERK_SIGN_UP_URL: routePath,
    NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL: routePath,
    NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL: routePath,
    NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: z.string().min(1),
  },
  // Client vars must be referenced statically so Next.js can inline them.
  experimental__runtimeEnv: {
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
    NEXT_PUBLIC_CLERK_SIGN_IN_URL: process.env.NEXT_PUBLIC_CLERK_SIGN_IN_URL,
    NEXT_PUBLIC_CLERK_SIGN_UP_URL: process.env.NEXT_PUBLIC_CLERK_SIGN_UP_URL,
    NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL:
      process.env.NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL,
    NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL:
      process.env.NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL,
    NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME:
      process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  },
  emptyStringAsUndefined: true,
  skipValidation: !!process.env.SKIP_ENV_VALIDATION,
});
