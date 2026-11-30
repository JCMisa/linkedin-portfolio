import Vapi from "@vapi-ai/web";

/**
 * Browser side of the voice assistant. It never creates calls: the server
 * does (POST /api/voice/call) and this only joins the returned room with
 * `vapi.reconnect()`, which makes no Vapi API request. So no key is needed;
 * the constructor just requires a string.
 */
export const vapi = new Vapi("server-created-calls-only");
