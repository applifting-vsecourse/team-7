import { ConflictException, NotFoundException } from "@nestjs/common";
import { expect, it } from "vitest";
import { mockDeep } from "vitest-mock-extended";
import type { Dog, Prisma, Subscription } from "@/generated/prisma/client";
import { findActiveDog, findOwnedDog } from "./owned-dog";

it("returns not found immediately for a missing or foreign dog", async () => {
  const prisma = mockDeep<Prisma.TransactionClient>();
  prisma.dog.findFirst.mockResolvedValue(null);
  await expect(findOwnedDog(prisma, "owner", "dog")).rejects.toBeInstanceOf(
    NotFoundException,
  );
  expect(prisma.dog.findFirst).toHaveBeenCalledExactlyOnceWith({
    where: { id: "dog", userId: "owner" },
    select: { id: true, archivedAt: true },
  });
  expect(prisma.subscription.findUnique).not.toHaveBeenCalled();
});

it("allows a Plus handler to view their archived dog and rejects writes", async () => {
  const prisma = mockDeep<Prisma.TransactionClient>();
  const archived = { id: "dog", archivedAt: new Date() };
  prisma.dog.findFirst.mockResolvedValue(archived as Dog);
  prisma.subscription.findUnique.mockResolvedValue({
    paidUntil: new Date(Date.now() + 60_000),
  } as Subscription);
  await expect(findOwnedDog(prisma, "owner", "dog")).resolves.toEqual(archived);
  await expect(findActiveDog(prisma, "owner", "dog")).rejects.toBeInstanceOf(
    ConflictException,
  );
});
