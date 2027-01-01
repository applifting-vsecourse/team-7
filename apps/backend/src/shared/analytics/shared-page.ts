import { Logger } from "@nestjs/common";
import type { Prisma } from "@/generated/prisma/client";
import { analyticsActor } from "./analytics-events";

export const referralCookie = "trainloop_share";
export const referralLifetimeMs = 30 * 60 * 1000;
const logger = new Logger("SharedPage");

// Only the short-lived click reference crosses the signup flow. No account
// or session identifier is passed into this function, even on OAuth signup.
export async function recordSharedRegistration(
  client: Prisma.TransactionClient,
  clickId: string,
) {
  try {
    const click = await client.sharedPageEvent.findUnique({
      where: {
        id: clickId,
        type: "clicked",
        occurredAt: { gte: new Date(Date.now() - referralLifetimeMs) },
      },
      select: { linkHash: true },
    });
    if (!click) return;
    // A replay of the cookie cannot turn one click into multiple signups.
    await client.sharedPageEvent.createMany({
      data: [
        {
          id: analyticsActor("registration:" + clickId),
          type: "registered",
          linkHash: click.linkHash,
        },
      ],
      skipDuplicates: true,
    });
  } catch {
    logger.warn("Could not record a shared page registration");
  }
}
