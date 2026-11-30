import "server-only";
import { sql } from "drizzle-orm";
import { ContactInquiries } from "@/db/schema";
import type { ConcernStatus } from "@/features/concerns/constants";

/**
 * A voice call's status. Calls have no status column; it is derived from
 * the two they have: not reviewed = new, reviewed with no action yet = in
 * progress, otherwise resolved. updateInquiryStatus (./actions.ts) writes
 * the reverse. Used by the admin inbox and the caller's own list.
 */
export const voiceCallStatus = sql<ConcernStatus>`case
  when coalesce(${ContactInquiries.isReviewed}, false) = false then 'new'
  when coalesce(${ContactInquiries.actionTaken}, 'pending') = 'pending' then 'in_progress'
  else 'resolved'
end`;
