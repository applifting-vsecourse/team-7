import type { Prisma } from "@/generated/prisma/client";

export const libraryDisciplineSelect = {
  id: true,
  name: true,
  description: true,
  category: true,
  catalogKey: true,
  userId: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.DisciplineSelect;

export const libraryGoalSelect = {
  id: true,
  name: true,
  criterion: true,
  disciplineId: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.GoalSelect;

export const libraryExerciseSelect = {
  id: true,
  name: true,
  procedure: true,
  steps: true,
  goalId: true,
  position: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ExerciseSelect;
