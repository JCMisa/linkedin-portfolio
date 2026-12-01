import { adminListRoute } from "@/features/admin/list-route";
import { adminCommentsQuerySchema } from "@/features/admin/schemas";
import { getRecentComments } from "@/features/admin/users-queries";

/** GET /api/admin/comments?q&cursor — owner only, next batch. */
export const GET = adminListRoute(adminCommentsQuerySchema, getRecentComments);
