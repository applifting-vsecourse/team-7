import { Logger } from "@nestjs/common";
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

const logger = new Logger("Analytics");

/**
 * For changes already committed outside a transaction (registration, a
 * finished upload, a catalog copy): a failed analytics write is logged and
 * never turns the user's successful request into an error.
 */
export async function recordAnalyticsEventBestEffort(
  client: Prisma.TransactionClient,
  userId: string,
  type: AnalyticsEventType,
) {
  try {
    await recordAnalyticsEvent(client, userId, type);
  } catch (error) {
    logger.error(`Could not record the ${type} analytics event`, error);
  }
}
