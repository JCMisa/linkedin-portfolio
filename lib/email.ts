import "server-only";
import { env } from "@/lib/env";

/**
 * Resend's shared sender. It can only deliver to the Resend account's own
 * address (OWNER_NOTIFY_EMAIL), which is all owner notifications need. To
 * email visitors, verify a domain in Resend and change this sender.
 */
const FROM = "JCM Portfolio <onboarding@resend.dev>";
const TIMEOUT_MS = 5000;

interface EmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Where "Reply" in the mail app goes (e.g. the visitor). */
  replyTo?: string;
}

/**
 * Sends one email through Resend's HTTP API. Never throws: a failed
 * notification must not fail the user's action. Returns whether it was sent.
 */
export async function sendEmail(input: EmailInput): Promise<boolean> {
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: FROM,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
        ...(input.replyTo && { reply_to: input.replyTo }),
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) {
      // Resend's error body has no secrets; the key is only in the header
      console.error("[email] Resend rejected:", res.status, await res.text());
      return false;
    }
    return true;
  } catch (error) {
    console.error("[email] send failed", error);
    return false;
  }
}

/** Escapes user text for safe inclusion in email HTML. */
export function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
