import { api } from "@/lib/api-client";

export type GoalSelection = { goalId: string; exerciseIds: string[] };

export const dogDisciplinePath = (dogId: string, disciplineId: string) =>
  `dogs/${encodeURIComponent(dogId)}/disciplines/${encodeURIComponent(disciplineId)}`;

export async function saveDisciplineSelection({
  dogId,
  disciplineId,
  goals,
}: {
  dogId: string;
  disciplineId: string;
  goals: GoalSelection[];
}) {
  await api.put(`${dogDisciplinePath(dogId, disciplineId)}/selection`, {
    json: { goals },
  });
}
