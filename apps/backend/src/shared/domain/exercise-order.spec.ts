import { expect, it } from "vitest";
import { mockDeep } from "vitest-mock-extended";
import type { Prisma } from "@/generated/prisma/client";
import { nextExercisePosition } from "./exercise-order";

it.each([
  [null, 0],
  [7, 8],
])("appends after position %s within the goal", async (position, next) => {
  const prisma = mockDeep<Prisma.TransactionClient>();
  prisma.exercise.aggregate.mockResolvedValue({
    _max: { position },
  } as Awaited<ReturnType<typeof prisma.exercise.aggregate>>);

  await expect(nextExercisePosition(prisma, "goal")).resolves.toBe(next);
  expect(prisma.exercise.aggregate).toHaveBeenCalledExactlyOnceWith({
    where: { goalId: "goal" },
    _max: { position: true },
  });
});
