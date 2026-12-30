import { z } from "zod";
import { generalObject, records } from "../../common/utils/record-validation.js";

export const notificationsSchema = z.object({ items: records({}), preferences: z.array(generalObject).max(50) }).strict();

export const ownerNotificationId = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export const ownerNotificationsRead = z.object({ ids: z.array(ownerNotificationId).min(1).max(200).optional() }).strict();
export const ownerNotificationReview = z.discriminatedUnion("status", [
  z.object({ status: z.literal("Approved") }).strict(),
  z.object({ status: z.literal("Rejected"), reason: z.string().trim().min(1).max(500) }).strict(),
]);
