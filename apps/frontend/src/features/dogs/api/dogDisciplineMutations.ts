import { savedItemSchema } from "@/entities/discipline/api/disciplinesQueryOptions";
import {
  categoryOf,
  type LibraryItemValues,
} from "@/entities/discipline/schemas/libraryItemSchema";
import type {
  ExerciseStatus,
  GoalStatus,
} from "@/entities/dog/schemas/statusSchema";
import { api } from "@/lib/api-client";
import { dogDisciplinePath, type GoalSelection } from "@/lib/api/dogSelection";

const goalPath = (dogId: string, disciplineId: string, goalId: string) =>
  `${dogDisciplinePath(dogId, disciplineId)}/goals/${encodeURIComponent(goalId)}`;

export async function createDogDiscipline(
  dogId: string,
  values: LibraryItemValues,
) {
  return savedItemSchema.parse(
    await api
      .post(`dogs/${encodeURIComponent(dogId)}/disciplines`, {
        json: {
          name: values.name,
          description: values.text,
          category: categoryOf(values),
        },
      })
      .json(),
  );
}

export async function removeDiscipline(dogId: string, disciplineId: string) {
  await api.delete(dogDisciplinePath(dogId, disciplineId));
}

export async function assignGoal(
  dogId: string,
  disciplineId: string,
  json: GoalSelection,
) {
  await api.post(`${dogDisciplinePath(dogId, disciplineId)}/goals`, { json });
}

export async function removeGoal(
  dogId: string,
  disciplineId: string,
  { goalId }: { goalId: string },
) {
  await api.delete(goalPath(dogId, disciplineId, goalId));
}

export type ExerciseAssignment = { goalId: string; exerciseId: string };

const exercisePath = (
  dogId: string,
  disciplineId: string,
  goalId: string,
  exerciseId: string,
) =>
  `${goalPath(dogId, disciplineId, goalId)}/exercises/${encodeURIComponent(exerciseId)}`;

export async function assignExercise(
  dogId: string,
  disciplineId: string,
  { goalId, exerciseId }: ExerciseAssignment,
) {
  await api.post(`${goalPath(dogId, disciplineId, goalId)}/exercises`, {
    json: { exerciseId },
  });
}

export async function removeExercise(
  dogId: string,
  disciplineId: string,
  { goalId, exerciseId }: ExerciseAssignment,
) {
  await api.delete(exercisePath(dogId, disciplineId, goalId, exerciseId));
}

export async function createDogGoal(
  dogId: string,
  disciplineId: string,
  { name, text }: LibraryItemValues,
) {
  await api.post(`${dogDisciplinePath(dogId, disciplineId)}/library-goals`, {
    json: { name, criterion: text },
  });
}

export async function createDogExercise(
  dogId: string,
  disciplineId: string,
  goalId: string,
  { name, text, steps }: LibraryItemValues,
) {
  await api.post(`${goalPath(dogId, disciplineId, goalId)}/library-exercises`, {
    json: { name, procedure: text, steps },
  });
}

export async function updateGoalStatus(
  dogId: string,
  disciplineId: string,
  goalId: string,
  status: GoalStatus,
) {
  await api.patch(goalPath(dogId, disciplineId, goalId), { json: { status } });
}

export async function updateExerciseStatus(
  dogId: string,
  disciplineId: string,
  goalId: string,
  exerciseId: string,
  status: ExerciseStatus,
) {
  await api.patch(exercisePath(dogId, disciplineId, goalId, exerciseId), {
    json: { status },
  });
}
