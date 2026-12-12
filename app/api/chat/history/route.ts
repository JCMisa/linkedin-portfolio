import { NextResponse } from "next/server";
import { getMyChatLogs } from "@/features/chatbot/queries";
import { getSessionUser } from "@/lib/auth";

const PRIVATE_NO_STORE = { "Cache-Control": "private, no-store" } as const;

/** GET /api/chat/history — the signed-in visitor's own saved chatbot questions. */
export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: PRIVATE_NO_STORE },
    );
  }
  return NextResponse.json(await getMyChatLogs(user.id), {
    headers: PRIVATE_NO_STORE,
  });
}
