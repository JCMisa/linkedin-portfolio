import { adminListRoute } from "@/features/admin/list-route";
import { adminMembersQuerySchema } from "@/features/admin/schemas";
import { getMembers } from "@/features/admin/users-queries";

/** GET /api/admin/members?q&filter&cursor — owner only, next batch. */
export const GET = adminListRoute(adminMembersQuerySchema, getMembers);
