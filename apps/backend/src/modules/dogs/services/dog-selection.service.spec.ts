import { expect, it } from "vitest";
import { mockDeep } from "vitest-mock-extended";
import type { DogDiscipline, Prisma } from "@/generated/prisma/client";
import { assignDogDiscipline } from "./dog-selection.service";

it("treats a repeated discipline assignment as an idempotent write", async () => {
  const prisma = mockDeep<Prisma.TransactionClient>();
  const scope = { dogId: "dog", disciplineId: "discipline", userId: "owner" };
  const existing: DogDiscipline = {
    dogId: scope.dogId,
    disciplineId: scope.disciplineId,
    createdAt: new Date(),
  };
  prisma.dogDiscipline.findUnique.mockResolvedValue(existing);

  await expect(assignDogDiscipline(prisma, scope)).resolves.toEqual(existing);
  expect(prisma.dogDiscipline.create).not.toHaveBeenCalled();
  expect(prisma.analyticsEvent.createMany).not.toHaveBeenCalled();
});
