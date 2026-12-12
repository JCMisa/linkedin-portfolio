/**
 * Response headers applied to every route (next.config.ts `headers()`).
 *
 * The CSP is deliberately narrow: it only sets directives that can't break
 * the third-party scripts this site loads (Clerk, Vapi, TradingView,
 * Cloudinary, microlink). A full script/connect allowlist would need nonces
 * and a report-only trial first.
 */
const contentSecurityPolicy = [
  "frame-ancestors 'none'", // no one may embed this site (clickjacking)
  "base-uri 'self'", // injected <base> tags can't redirect relative URLs
  "form-action 'self'", // prevent forms from posting to external origins
  "object-src 'none'", // no Flash/plugins
  "upgrade-insecure-requests",
].join("; ");

export const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  // Older browsers that ignore frame-ancestors
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains",
  },
  // Only this site may use the microphone (voice assistant); nothing may use
  // the camera, location or payment APIs, including embedded widgets.
  {
    key: "Permissions-Policy",
    value: "microphone=(self), camera=(), geolocation=(), payment=()",
  },
];
