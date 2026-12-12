import { getFeedbackForReview } from "@/features/admin/queries";
import { adminListRoute } from "@/features/admin/list-route";
import { adminFeedbackQuerySchema } from "@/features/admin/schemas";

/** GET /api/admin/feedback?status&cursor — owner only, next batch. */
export const GET = adminListRoute(
  adminFeedbackQuerySchema,
  ({ status, cursor }) => getFeedbackForReview(status, cursor),
);
