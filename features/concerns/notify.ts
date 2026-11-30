import "server-only";
import { escapeHtml, sendEmail } from "@/lib/email";
import { env } from "@/lib/env";
import { siteConfig } from "@/lib/seo";
import { topicLabel, type ConcernTopic } from "./constants";

/**
 * Emails the owner about a new message. "Reply" in the mail app goes
 * straight to the sender. Best-effort: never throws.
 */
export async function notifyOwnerOfConcern(concern: {
  name: string;
  email: string;
  topic: ConcernTopic;
  subject: string;
  message: string;
}) {
  const topic = topicLabel(concern.topic);
  const e = {
    name: escapeHtml(concern.name),
    email: escapeHtml(concern.email),
    subject: escapeHtml(concern.subject),
    message: escapeHtml(concern.message).replace(/\n/g, "<br>"),
    topic: escapeHtml(topic),
  };
  const adminUrl = `${siteConfig.url}/admin`;

  // Email clients can't read CSS variables, so the inline colors mirror the
  // light tokens in app/globals.css (same exception as lib/og-image.tsx).

  return sendEmail({
    to: env.OWNER_NOTIFY_EMAIL,
    replyTo: concern.email,
    subject: `New message: ${concern.subject}`,
    text: [
      `${concern.name} <${concern.email}> sent a message (${topic}).`,
      "",
      `Subject: ${concern.subject}`,
      "",
      concern.message,
      "",
      `Reply to this email to answer them, or manage it at ${adminUrl}`,
    ].join("\n"),
    html: `<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;font-size:15px;line-height:1.5;color:#191919;max-width:560px">
  <p style="margin:0 0 4px;color:#666">New message from your portfolio · ${e.topic}</p>
  <h2 style="margin:0 0 16px;font-size:20px">${e.subject}</h2>
  <p style="margin:0 0 16px"><strong>${e.name}</strong> &lt;${e.email}&gt;</p>
  <div style="padding:16px;border:1px solid #e0dfdc;border-radius:8px;white-space:normal">${e.message}</div>
  <p style="margin:16px 0 0;color:#666">Reply to this email to answer ${e.name} directly, or <a href="${adminUrl}" style="color:#0a66c2">open your dashboard</a>.</p>
</div>`,
  });
}
