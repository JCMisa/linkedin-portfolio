import { NextResponse } from "next/server";

/** Prevents browser or CDN caching on user-specific API responses. */
export const PRIVATE_NO_STORE = {
  "Cache-Control": "private, no-store",
} as const;

/** Returns JSON with `Cache-Control: private, no-store` merged into headers. */
export function jsonPrivate(data: unknown, init?: ResponseInit) {
  return NextResponse.json(data, {
    ...init,
    headers: { ...PRIVATE_NO_STORE, ...init?.headers },
  });
}
