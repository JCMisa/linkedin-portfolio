"use client";

import { usePathname } from "next/navigation";
import AIChatbot from "./AIChatbot";

const AUTH_PATH = /^\/sign-(in|up)(\/|$)/;

/**
 * The floating JCM AI button. Hidden on the auth pages, where it would cover
 * the form and can't be used (chatting needs an account). Hidden rather than
 * unmounted, so a conversation survives the visit.
 */
export function ChatbotDock() {
  return (
    <div
      hidden={AUTH_PATH.test(usePathname())}
      className="fixed right-3 bottom-3"
    >
      <AIChatbot />
    </div>
  );
}
