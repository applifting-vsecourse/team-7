import type { ExerciseStep } from "../schemas/exerciseStepsSchema";
import { queryOptions } from "@tanstack/react-query";

import { api } from "@/lib/api-client";

export type DogRef = { id: string; name: string };

export type DisciplineSummary = {
  id: string;
  name: string;
  description: string | null;
  /** Catalog category key (#14); null for a discipline without one. */
  category: string | null;
  /** Source discipline in the catalog; null for the handler's own. */
  catalogKey: string | null;
  goalCount: number;
  exerciseCount: number;
  dogs: DogRef[];
};

export type Exercise = {
  id: string;
  name: string;
  procedure: string | null;
  steps?: ExerciseStep[];
  dogCount: number;
};

export type Goal = {
  id: string;
  name: string;
  criterion: string | null;
  exercises: Exercise[];
  dogs: DogRef[];
  // Includes dogs locked on Free (hidden from `dogs`): delete warnings count them.
  dogCount: number;
};

export type DisciplineDog = DogRef & {
  goalCount: number;
  completedGoalCount: number;
  exerciseCount: number;
};

export type DisciplineDetail = {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  catalogKey: string | null;
  goals: Goal[];
  dogs: DisciplineDog[];
  dogCount: number;
};

// Every library mutation invalidates this prefix: lists and details share it.
export const disciplinesKey = (userId: string | undefined) =>
  ["disciplines", userId] as const;

export const disciplinesQueryOptions = (userId: string | undefined) =>
  queryOptions({
    queryKey: [...disciplinesKey(userId), "list"],
    queryFn: ({ signal }) =>
      api.get("disciplines", { signal }).json<DisciplineSummary[]>(),
    enabled: Boolean(userId),
  });

export const disciplineQueryOptions = (
  userId: string | undefined,
  disciplineId: string,
) =>
  queryOptions({
    queryKey: [...disciplinesKey(userId), "detail", disciplineId],
    queryFn: ({ signal }) =>
      api
        .get(`disciplines/${encodeURIComponent(disciplineId)}`, { signal })
        .json<DisciplineDetail>(),
    enabled: Boolean(userId && disciplineId),
  });
