import { NextResponse, type NextRequest } from "next/server";
import { getCertificatesPage } from "@/features/certificates/queries";
import { certificatesQuerySchema } from "@/features/certificates/schemas";

/** GET /api/certificates?cursor&limit — the next batch on /certificates. */
export async function GET(req: NextRequest) {
  const parsed = certificatesQuerySchema.safeParse(
    Object.fromEntries(req.nextUrl.searchParams),
  );
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid query" }, { status: 400 });
  }
  return NextResponse.json(await getCertificatesPage(parsed.data));
}
