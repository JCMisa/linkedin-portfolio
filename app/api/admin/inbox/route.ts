import { getInbox } from "@/features/admin/inbox-queries";
import { adminListRoute } from "@/features/admin/list-route";
import { adminInboxQuerySchema } from "@/features/admin/schemas";

/** GET /api/admin/inbox?status&type&cursor — owner only, next batch. */
export const GET = adminListRoute(adminInboxQuerySchema, getInbox);
