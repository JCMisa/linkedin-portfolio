import { adminListRoute } from "@/features/admin/list-route";
import { getHiddenComments } from "@/features/admin/posts-queries";
import { adminHiddenCommentsQuerySchema } from "@/features/admin/schemas";

/** GET /api/admin/hidden-comments?cursor — owner only, next batch. */
export const GET = adminListRoute(
  adminHiddenCommentsQuerySchema,
  getHiddenComments,
);
