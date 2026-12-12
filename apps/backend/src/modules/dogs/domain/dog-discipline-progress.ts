import type { DogDisciplineProgress } from "@/modules/dogs/domain/dog-details";
import { successRate } from "@/modules/overview/domain/training-stats";
import type { DogGoalStatus } from "@/shared/domain/dog-training-status";

type ProgressInput = {
  disciplines: {
    discipline: Pick<DogDisciplineProgress, "id" | "name" | "description">;
  }[];
  goals: {
    goal: { disciplineId: string };
    status: DogGoalStatus;
    _count: { exercises: number };
  }[];
  exercises: { id: string; goal: { disciplineId: string } }[];
  recent: {
    exerciseId: string | null;
    ratingSum: number;
    ratingCount: number;
    successfulAttempts: number | null;
    totalAttempts: number | null;
  }[];
  latest: { exerciseId: string | null; completedAt: Date | null }[];
};

export function dogDisciplineProgress({
  disciplines,
  goals,
  exercises,
  recent,
  latest,
}: ProgressInput): DogDisciplineProgress[] {
  const disciplineByExercise = new Map(
    exercises.map(({ id, goal }) => [id, goal.disciplineId]),
  );
  const recentByDiscipline = new Map<string, ProgressInput["recent"]>();
  // Lessons with a trainer have no exercise and no discipline.
  for (const entry of recent) {
    if (!entry.exerciseId) continue;
    const disciplineId = disciplineByExercise.get(entry.exerciseId);
    if (!disciplineId) continue;
    const totals = recentByDiscipline.get(disciplineId) ?? [];
    totals.push(entry);
    recentByDiscipline.set(disciplineId, totals);
  }

  const trainingByDiscipline = new Map<
    string,
    DogDisciplineProgress["exerciseTraining"]
  >();
  const lastTraining = new Map<string, Date>();
  for (const { exerciseId, completedAt } of latest) {
    if (!exerciseId || !completedAt) continue;
    const disciplineId = disciplineByExercise.get(exerciseId);
    if (!disciplineId) continue;
    const trainings = trainingByDiscipline.get(disciplineId) ?? [];
    trainings.push({ exerciseId, lastTrainingAt: completedAt });
    trainingByDiscipline.set(disciplineId, trainings);
    const previous = lastTraining.get(disciplineId);
    if (!previous || completedAt > previous)
      lastTraining.set(disciplineId, completedAt);
  }

  return disciplines.map(({ discipline }) => {
    const selected = goals.filter(
      ({ goal }) => goal.disciplineId === discipline.id,
    );
    const totals = recentByDiscipline.get(discipline.id) ?? [];
    const ratingCount = totals.reduce(
      (sum, entry) => sum + entry.ratingCount,
      0,
    );
    return {
      ...discipline,
      averageRating: ratingCount
        ? totals.reduce((sum, entry) => sum + entry.ratingSum, 0) / ratingCount
        : null,
      averageSuccessRate: successRate(totals),
      lastTrainingAt: lastTraining.get(discipline.id) ?? null,
      exerciseTraining: trainingByDiscipline.get(discipline.id) ?? [],
      goalCount: selected.length,
      completedGoalCount: selected.filter(
        ({ status }) => status === "completed",
      ).length,
      exerciseCount: selected.reduce(
        (sum, goal) => sum + goal._count.exercises,
        0,
      ),
    };
  });
}
