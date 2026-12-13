import { expect, it } from "vitest";
import { mockDeep } from "vitest-mock-extended";
import type { PrismaService } from "@/core/prisma/prisma.service";
import type { User } from "@/generated/prisma/client";
import { OnboardingService } from "./onboarding.service";

it("returns an empty tour when the handler has no dog", async () => {
  const prisma = mockDeep<PrismaService>();
  prisma.user.findUniqueOrThrow.mockResolvedValue({
    onboardingStatus: "pending",
    onboardingStep: null,
    onboardingCardHidden: false,
  } as User);
  prisma.subscription.findUnique.mockResolvedValue(null);
  prisma.dog.findMany.mockResolvedValue([]);
  prisma.dog.findFirst.mockResolvedValue(null);
  prisma.scheduledExercise.count.mockResolvedValue(0);
  const service = new OnboardingService(prisma);

  await expect(service.get("owner", new Date("2026-12-07"))).resolves.toEqual({
    status: "pending",
    step: null,
    cardHidden: false,
    hasDog: false,
    hasDiscipline: false,
    hasWeekPlan: false,
    dogId: null,
    disciplineId: null,
    eventId: null,
    eventStartsAt: null,
    hasGoal: false,
    hasExercise: false,
  });
  expect(prisma.dogGoal.count).not.toHaveBeenCalled();
  expect(prisma.dogExercise.count).not.toHaveBeenCalled();
});
