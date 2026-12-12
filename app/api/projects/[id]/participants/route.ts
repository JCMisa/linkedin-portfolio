import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  getCommentParticipants,
  getProjectById,
} from "@/features/projects/queries";
import { jsonPrivate } from "@/lib/api-route";
import { getSessionUser } from "@/lib/auth";

/**
 * GET /api/projects/:id/participants — public participant profiles (`id`,
 * `name`, `image`, `headline`, `isOwner`) for signed-in commenters on this
 * project (plus the site owner) for `@mentions` autocomplete.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) {
    return jsonPrivate({ error: "Invalid request" }, { status: 400 });
  }

  const user = await getSessionUser();
  if (!user) {
    return jsonPrivate({ error: "Unauthorized" }, { status: 401 });
  }

  const project = await getProjectById(id);
  if (!project) {
    return jsonPrivate({ error: "Project not found" }, { status: 404 });
  }

  return jsonPrivate(await getCommentParticipants(id));
}
