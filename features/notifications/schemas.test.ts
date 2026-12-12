import { describe, expect, it } from "vitest";
import { NOTIFICATION_ID_MAX } from "./constants";
import { markNotificationReadSchema } from "./schemas";

describe("markNotificationReadSchema", () => {
  it("accepts valid notification ids", () => {
    const uuid = crypto.randomUUID();
    expect(
      markNotificationReadSchema.safeParse({ notificationId: `reply-${uuid}` })
        .success,
    ).toBe(true);
    expect(
      markNotificationReadSchema.safeParse({
        notificationId: `comment_reaction-${uuid}`,
      }).success,
    ).toBe(true);
    expect(
      markNotificationReadSchema.safeParse({ notificationId: "member-42" })
        .success,
    ).toBe(true);
  });

  it("rejects empty, invalid, or oversized ids", () => {
    expect(
      markNotificationReadSchema.safeParse({ notificationId: "" }).success,
    ).toBe(false);
    expect(
      markNotificationReadSchema.safeParse({ notificationId: "bad id!" })
        .success,
    ).toBe(false);
    expect(
      markNotificationReadSchema.safeParse({
        notificationId: `reply-${"a".repeat(NOTIFICATION_ID_MAX)}`,
      }).success,
    ).toBe(false);
  });
});
