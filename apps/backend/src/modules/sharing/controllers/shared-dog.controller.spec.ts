import { HEADERS_METADATA } from "@nestjs/common/constants";
import type { Request } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockDeep } from "vitest-mock-extended";
import { SharedDogService } from "@/modules/sharing/services/shared-dog.service";
import type { BetterAuth } from "@/shared/auth/providers/better-auth.provider";
import { getSessionFromRequest } from "@/shared/auth/utils/get-session-from-request";
import { SharedDogController } from "./shared-dog.controller";

vi.mock("@/shared/auth/providers/better-auth.provider", async () => {
  const { Inject } = await import("@nestjs/common");
  return { InjectBetterAuth: Inject("BetterAuth") };
});
vi.mock("@/shared/auth/utils/get-session-from-request", () => ({
  getSessionFromRequest: vi.fn(),
}));

type Session = Awaited<ReturnType<typeof getSessionFromRequest>>;

describe("public shared dog controller", () => {
  const service = mockDeep<SharedDogService>();
  const controller = new SharedDogController(service, {} as BetterAuth);
  const request = {} as Request;
  const getSession = vi.mocked(getSessionFromRequest);

  beforeEach(() => vi.resetAllMocks());

  it("passes the signed-in viewer to the summary", async () => {
    getSession.mockResolvedValue({ user: { id: "user-a" } } as Session);
    await controller.getSummary("token", request);
    expect(service.getSummary).toHaveBeenCalledWith("token", "user-a");
  });

  it("treats a missing or broken session as an anonymous viewer", async () => {
    getSession.mockResolvedValueOnce(null);
    await controller.getSummary("token", request);
    getSession.mockRejectedValueOnce(new Error("bad cookie"));
    await controller.getSummary("token", request);
    expect(service.getSummary.mock.calls).toEqual([
      ["token", null],
      ["token", null],
    ]);
  });

  it.each(["getSummary", "getExercise"] as const)(
    "forbids caching the %s response",
    (method) => {
      // Nest's @Header() metadata; the summary differs for the owner and a
      // revoked link must not live on in any cache.
      expect(
        Reflect.getMetadata(
          HEADERS_METADATA,
          SharedDogController.prototype[method],
        ),
      ).toContainEqual({ name: "Cache-Control", value: "private, no-store" });
    },
  );
});
