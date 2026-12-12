import "server-only";
import { createHmac } from "node:crypto";
import type { TransientAssistantDTO } from "@vapi-ai/web/dist/api";
import { env } from "@/lib/env";
import { formatCallLimit, VOICE_CALL_MAX_SECONDS } from "../constants";
import { sanitizePromptName } from "../schemas";

/*
 * Voice calls are created here, never in the browser. The browser only gets
 * the call's room URL and joins it (`vapi.reconnect`), so it can't change
 * the assistant, its prompt or the time limit, and no Vapi key ships to it.
 */

const VAPI_API = "https://api.vapi.ai";
/** The signed token is used once, right away, by this server. */
const TOKEN_TTL_SECONDS = 60;

const base64url = (value: string | Buffer) =>
  Buffer.from(value).toString("base64url");

/**
 * A short-lived Vapi token for creating one web call, signed with the
 * private key (HS256, as Vapi requires). Web calls only accept "public"
 * tokens; this one never leaves the server.
 * https://docs.vapi.ai/customization/jwt-authentication
 */
function signCallToken() {
  const header = base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = base64url(
    JSON.stringify({
      orgId: env.VAPI_ORG_ID,
      exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS,
      token: { tag: "public" },
    }),
  );
  const signature = createHmac("sha256", env.VAPI_PRIVATE_API_KEY)
    .update(`${header}.${payload}`)
    .digest("base64url");
  return `${header}.${payload}.${signature}`;
}

/**
 * Said by the assistant to close the call. Listed in `endCallPhrases`, so
 * Vapi hangs up right after it instead of waiting for the caller.
 */
const CLOSING_LINE = "John will get back to you soon";

/** The assistant every call uses; the time limits live here only. */
function assistantFor(userName: string): TransientAssistantDTO {
  const safeName = sanitizePromptName(userName);
  const limit = formatCallLimit(VOICE_CALL_MAX_SECONDS);
  return {
    name: "JCM Portfolio Assistant",
    // Asks for the reason straight away: no small talk to pay for
    firstMessage: `Hi ${safeName}! I'm JCM, John Carlo's assistant. What would you like to talk to John about?`,
    transcriber: { provider: "assembly-ai", language: "en" },
    voice: { provider: "vapi", voiceId: "Elliot", speed: 1.1 },
    // Vapi ends the call itself at the limit, whatever the browser does
    maxDurationSeconds: VOICE_CALL_MAX_SECONDS,
    endCallPhrases: [CLOSING_LINE],
    // No audio recording is kept at Vapi: only the transcript is used
    artifactPlan: { recordingEnabled: false },
    model: {
      provider: "google",
      model: "gemini-2.5-flash",
      messages: [
        {
          role: "system",
          content: `You are JCM, the voice receptionist on John Carlo Misa's portfolio (he is a software developer and virtual assistant). You are talking to "${safeName}"; you already know their name, so never ask for it.

Collect exactly three things, one question at a time, in this order:
1. Why they are reaching out (a project, a job offer, a question...). You already asked this in your greeting; just listen.
2. Their email address. Read it back once to confirm the spelling.
3. Their phone number. It is optional: if they'd rather not share it, say that's fine and move on.

Rules:
- The call ends automatically after ${limit}, so be brief: one short sentence per reply.
- Don't answer technical questions or discuss prices; say John will cover that when he replies.
- If they go off topic, steer them back to the next missing item.
- As soon as you have the reason and the email (and the phone number or a refusal), say exactly: "Thanks, ${safeName}! ${CLOSING_LINE}. Goodbye!"`,
        },
      ],
    },
  };
}

export type CreatedWebCall = { id: string; webCallUrl: string };

/** Creates one web call on Vapi for this user. Throws if Vapi refuses. */
export async function createWebCall(userName: string): Promise<CreatedWebCall> {
  const res = await fetch(`${VAPI_API}/call/web`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${signCallToken()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ assistant: assistantFor(userName) }),
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });

  if (!res.ok) {
    // Status and Vapi's message only; never the token or the request body
    const detail = await res.text().catch(() => "");
    throw new Error(`Vapi call creation failed (${res.status}): ${detail}`);
  }

  const call = (await res.json()) as {
    id?: string;
    webCallUrl?: string;
    transport?: { callUrl?: string };
  };
  const webCallUrl = call.webCallUrl ?? call.transport?.callUrl;
  if (!call.id || !webCallUrl) {
    throw new Error("Vapi call creation returned no id or room URL");
  }
  return { id: call.id, webCallUrl };
}

/* One-time call tickets: a transcript can be saved only for a call this
   server started for this user, and only once. */

const TICKET_TTL_SECONDS = 30 * 60;
export const callTicketKey = (callId: string) => `voice:call:${callId}`;
export { TICKET_TTL_SECONDS };
