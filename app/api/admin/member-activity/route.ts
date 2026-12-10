import { adminListRoute } from "@/features/admin/list-route";
import {
  getMemberComments,
  getMemberReactions,
  getMemberShares,
} from "@/features/admin/member-queries";
import { adminMemberActivityQuerySchema } from "@/features/admin/schemas";

/** GET /api/admin/member-activity?userId&tab&cursor — owner only, next batch. */
export const GET = adminListRoute(
  adminMemberActivityQuerySchema,
  async ({ userId, tab, cursor }) => {
    switch (tab) {
      case "reactions":
        return getMemberReactions({ userId, cursor });
      case "shares":
        return getMemberShares({ userId, cursor });
      case "comments":
        return getMemberComments({ userId, cursor });
    }
  },
);
