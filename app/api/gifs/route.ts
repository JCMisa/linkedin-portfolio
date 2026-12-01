import { NextResponse, type NextRequest } from "next/server";
import { isGiphyConfigured, searchGifs } from "@/features/projects/lib/giphy";
import { gifQuerySchema } from "@/features/projects/schemas";
import { getSessionUser } from "@/lib/auth";
import { checkLimit } from "@/lib/rate-limit";

/**
 * GET /api/gifs?q&offset — GIF search for the comment composer (trending
 * when q is empty), 24 per batch. Signed-in members only. The browser never
 * talks to GIPHY's API or sees our key.
 */
export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: "Sign in to add GIFs." },
      { status: 401 },
    );
  }
  if (!isGiphyConfigured()) {
    return NextResponse.json(
      { error: "GIFs aren't available right now." },
      { status: 503 },
    );
  }

  const query = gifQuerySchema.safeParse(
    Object.fromEntries(req.nextUrl.searchParams),
  );
  if (!query.success) {
    return NextResponse.json({ error: "Invalid search." }, { status: 400 });
  }

  const { allowed, retryAfterSec } = await checkLimit("gif", user.userId);
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many searches. Wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(retryAfterSec) } },
    );
  }

  try {
    const page = await searchGifs(query.data.q, query.data.offset);
    return NextResponse.json(page, {
      headers: { "Cache-Control": "private, max-age=1800" },
    });
  } catch (error) {
    console.error("[gifs] search failed", error);
    return NextResponse.json(
      { error: "Couldn't load GIFs. Try again." },
      { status: 502 },
    );
  }
}
