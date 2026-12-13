import { NotFoundException } from "@nestjs/common";
import { expect, it } from "vitest";
import { mockDeep } from "vitest-mock-extended";
import type { PrismaService } from "@/core/prisma/prisma.service";
import { UserSettingsService } from "./user-settings.service";

it("updates only the owner's email notification preference", async () => {
  const prisma = mockDeep<PrismaService>();
  const preferences = { emailNotificationsEnabled: false };
  const service = new UserSettingsService(prisma);
  prisma.user.updateManyAndReturn
    .mockResolvedValueOnce([
      preferences as Awaited<
        ReturnType<typeof prisma.user.updateManyAndReturn>
      >[number],
    ])
    .mockResolvedValueOnce([]);

  await expect(service.update("owner", preferences)).resolves.toEqual(
    preferences,
  );
  expect(prisma.user.updateManyAndReturn).toHaveBeenCalledExactlyOnceWith({
    where: { id: "owner" },
    data: preferences,
    select: { emailNotificationsEnabled: true },
  });
  await expect(service.update("deleted", preferences)).rejects.toBeInstanceOf(
    NotFoundException,
  );
});
