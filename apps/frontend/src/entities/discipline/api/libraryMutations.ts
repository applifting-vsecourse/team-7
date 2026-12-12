import { z } from "zod";

import {
  categoryOf,
  type LibraryItemValues,
} from "@/entities/discipline/schemas/libraryItemSchema";
import { api } from "@/lib/api-client";

import { savedItemSchema } from "./disciplinesQueryOptions";

const path = (...segments: string[]) =>
  segments.map(encodeURIComponent).join("/");
const disciplineFields = (values: LibraryItemValues) => ({
  name: values.name,
  description: values.text,
  category: categoryOf(values),
});
const goalFields = (values: LibraryItemValues) => ({
  name: values.name,
  criterion: values.text,
});
const exerciseFields = (values: LibraryItemValues) => ({
  name: values.name,
  procedure: values.text,
  steps: values.steps,
});

export async function createDiscipline(values: LibraryItemValues) {
  return savedItemSchema.parse(
    await api.post("disciplines", { json: disciplineFields(values) }).json(),
  );
}

export async function updateDiscipline({
  id,
  values,
}: {
  id: string;
  values: LibraryItemValues;
}) {
  return savedItemSchema.parse(
    await api
      .patch(path("disciplines", id), { json: disciplineFields(values) })
      .json(),
  );
}

export async function copyCatalogDiscipline({
  key,
  lng,
}: {
  key: string;
  lng: string;
}) {
  return savedItemSchema
    .extend({ created: z.boolean() })
    .parse(
      await api.post(path("catalog", key, "copy"), { json: { lng } }).json(),
    );
}

export async function deleteDiscipline(id: string) {
  await api.delete(path("disciplines", id));
}

export async function createGoal({
  disciplineId,
  values,
}: {
  disciplineId: string;
  values: LibraryItemValues;
}) {
  return savedItemSchema.parse(
    await api
      .post(path("disciplines", disciplineId, "goals"), {
        json: goalFields(values),
      })
      .json(),
  );
}

export async function updateGoal({
  id,
  values,
}: {
  id: string;
  values: LibraryItemValues;
}) {
  return savedItemSchema.parse(
    await api.patch(path("goals", id), { json: goalFields(values) }).json(),
  );
}

export async function deleteGoal(id: string) {
  await api.delete(path("goals", id));
}

export async function createExercise({
  goalId,
  values,
}: {
  goalId: string;
  values: LibraryItemValues;
}) {
  return savedItemSchema.parse(
    await api
      .post(path("goals", goalId, "exercises"), {
        json: exerciseFields(values),
      })
      .json(),
  );
}

export async function updateExercise({
  id,
  values,
}: {
  id: string;
  values: LibraryItemValues;
}) {
  return savedItemSchema.parse(
    await api
      .patch(path("exercises", id), { json: exerciseFields(values) })
      .json(),
  );
}

export async function deleteExercise(id: string) {
  await api.delete(path("exercises", id));
}

export type ExerciseOrder = { goalId: string; exerciseIds: string[] };

export async function reorderExercises({ goalId, exerciseIds }: ExerciseOrder) {
  await api.put(path("goals", goalId, "exercise-order"), {
    json: { exerciseIds },
  });
}
