import { getActivityPage } from "@/features/admin/activity-queries";
import { activityKinds } from "@/features/admin/constants";
import { adminListRoute } from "@/features/admin/list-route";
import { adminActivityQuerySchema } from "@/features/admin/schemas";

/** GET /api/admin/activity?kind&cursor — owner only, next batch. */
export const GET = adminListRoute(
  adminActivityQuerySchema,
  ({ kind, cursor }) => getActivityPage({ kinds: activityKinds(kind), cursor }),
);
