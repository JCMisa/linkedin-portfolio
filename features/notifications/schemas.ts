import { z } from "zod";
import { NOTIFICATION_ID_MAX } from "./constants";

export const markNotificationReadSchema = z.object({
  notificationId: z
    .string()
    .trim()
    .min(1)
    .max(NOTIFICATION_ID_MAX)
    .regex(/^[a-z_]+-[0-9a-f-]+$/i, "Invalid notification id"),
});
