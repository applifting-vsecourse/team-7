import type { ExerciseStep } from "@/shared/domain/exercise-steps";

export const NAME_MAX_LENGTH = 100;
export const TEXT_MAX_LENGTH = 1000;

export type DisciplineInput = {
  name: string;
  description?: string;
  category?: string | null;
};

export type GoalInput = {
  name: string;
  criterion?: string;
};

export type ExerciseInput = {
  name: string;
  procedure?: string;
  steps?: ExerciseStep[];
};

export type LibraryDiscipline = {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  catalogKey: string | null;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
};

export type LibraryGoal = {
  id: string;
  name: string;
  criterion: string | null;
  disciplineId: string;
  createdAt: Date;
  updatedAt: Date;
};

export type LibraryExercise = {
  id: string;
  name: string;
  procedure: string | null;
  steps: unknown;
  goalId: string;
  position: number;
  createdAt: Date;
  updatedAt: Date;
};
