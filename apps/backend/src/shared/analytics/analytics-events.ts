import { createHash } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { AnalyticsEventType } from "@/generated/prisma/enums";

/** Every analytics event type, for DTOs and Swagger. */
export const analyticsEventTypes = Object.values(AnalyticsEventType);

/**
 * Pseudonymous, stable user key for product analytics (#39). The backfill in
 * migration 20261204120000_analytics_events computes the same value in SQL:
 * encode(sha256(convert_to("userId", 'UTF8')), 'hex').
 */
export const analyticsActor = (userId: string) =>
  createHash("sha256").update(userId, "utf8").digest("hex");

/**
 * Appends product analytics events inside the caller's transaction, so an
 * event exists exactly when the change it describes was committed. Stores
 * only the type, the time and the pseudonymous actor: never names, emails,
 * notes or dog details.
 */
export async function recordAnalyticsEvent(
  tx: Prisma.TransactionClient,
  userId: string,
  type: AnalyticsEventType,
  count = 1,
) {
  if (count < 1) return;
  const actorHash = analyticsActor(userId);
  await tx.analyticsEvent.createMany({
    data: Array.from({ length: count }, () => ({ type, actorHash })),
  });
}
