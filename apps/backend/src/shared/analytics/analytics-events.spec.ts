import { Logger } from "@nestjs/common";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Prisma } from "@/generated/prisma/client";
import {
  analyticsActor,
  recordAnalyticsEventBestEffort,
} from "./analytics-events";

const clientWith = (createMany: ReturnType<typeof vi.fn>) =>
  ({ analyticsEvent: { createMany } }) as unknown as Prisma.TransactionClient;

describe("best-effort analytics events", () => {
  afterEach(() => vi.restoreAllMocks());

  it("stores the event", async () => {
    const createMany = vi.fn().mockResolvedValue({ count: 1 });

    await recordAnalyticsEventBestEffort(
      clientWith(createMany),
      "user-a",
      "video_uploaded",
    );

    expect(createMany).toHaveBeenCalledWith({
      data: [{ type: "video_uploaded", actorHash: analyticsActor("user-a") }],
    });
  });

  it("logs a failed write instead of throwing", async () => {
    const error = vi
      .spyOn(Logger.prototype, "error")
      .mockImplementation(() => {});
    const failure = new Error("db down");

    await expect(
      recordAnalyticsEventBestEffort(
        clientWith(vi.fn().mockRejectedValue(failure)),
        "user-a",
        "user_registered",
      ),
    ).resolves.toBeUndefined();

    expect(error).toHaveBeenCalledWith(
      "Could not record the user_registered analytics event",
      failure,
    );
  });
});
