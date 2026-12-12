import type Vapi from "@vapi-ai/web";

let instance: Vapi | null = null;
let loading: Promise<Vapi> | null = null;

/**
 * Lazily loads `@vapi-ai/web` only when the visitor starts a voice call so the
 * heavy WebRTC/Daily SDK stays out of `/contact/assistant`'s initial bundle.
 * Never creates calls: the server does (POST /api/voice/call) and the browser
 * only joins via `vapi.reconnect()`.
 */
export async function getVapi(): Promise<Vapi> {
  if (instance) return instance;
  if (!loading) {
    loading = import("@vapi-ai/web").then(({ default: VapiCtor }) => {
      instance = new VapiCtor("server-created-calls-only");
      return instance;
    });
  }
  return loading;
}

/** Returns the already-initialized Vapi client, if a call was started. */
export function getActiveVapi(): Vapi | null {
  return instance;
}
