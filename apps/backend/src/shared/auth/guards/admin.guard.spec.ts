import { ExecutionContext, ForbiddenException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import type { BetterAuth } from "@/shared/auth/providers/better-auth.provider";
import { getSessionFromRequest } from "@/shared/auth/utils/get-session-from-request";
import { AdminGuard } from "./admin.guard";

vi.mock("@/shared/auth/providers/better-auth.provider", async () => {
  const { Inject } = await import("@nestjs/common");
  return { InjectBetterAuth: Inject("BetterAuth") };
});
vi.mock("@/shared/auth/utils/get-session-from-request", () => ({
  getSessionFromRequest: vi.fn(),
}));

type Session = Awaited<ReturnType<typeof getSessionFromRequest>>;

const run = (role: string) => {
  vi.mocked(getSessionFromRequest).mockResolvedValue({
    user: { id: "u", emailVerified: true, role },
  } as unknown as Session);
  const request = {};
  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
  } as ExecutionContext;
  return new AdminGuard({} as BetterAuth).canActivate(context);
};

describe("AdminGuard", () => {
  it("rejects a signed-in user without the admin role with 403", async () => {
    await expect(run("user")).rejects.toThrow(ForbiddenException);
  });

  it("lets an admin through", async () => {
    await expect(run("admin")).resolves.toBe(true);
  });
});
