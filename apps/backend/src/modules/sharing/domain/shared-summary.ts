import type {
  SharedDiscipline,
  SharedDog,
  SharedLastTraining,
} from "./shared-dog";
import type {
  DogExerciseStatus,
  DogGoalStatus,
} from "@/generated/prisma/client";

type Named = { id: string; name: string };

export type SharedSummaryInput = {
  dog: SharedDog["dog"] & { id: string; userId: string; handlerName: string };
  viewerId: string | null;
  /** The dog's disciplines in display order. */
  disciplines: Named[];
  /** The dog's goals in display order, each with its assigned exercises. */
  goals: {
    status: DogGoalStatus;
    goal: Named & { disciplineId: string };
    exercises: { status: DogExerciseStatus; exercise: Named }[];
  }[];
  /** Rating sums of the last 30 days, per exercise. */
  recentRatings: { exerciseId: string | null; total: number; count: number }[];
  /** The latest completed training of each exercise. */
  latestTrainings: (SharedLastTraining & { exerciseId: string | null })[];
  /** Every library exercise of the disciplines, with its discipline. */
  libraryExercises: { id: string; disciplineId: string }[];
};

type Rating = { total: number; count: number };
const average = (rating: Rating | undefined) =>
  rating?.count ? rating.total / rating.count : null;

/**
 * The public summary of a shared dog. A discipline without assigned goals is
 * neither shown nor counted; ratings count every exercise of a discipline,
 * like the dog profile. The dog's ID goes only to its owner.
 */
export function sharedSummary(input: SharedSummaryInput): SharedDog {
  const { dog, viewerId, goals } = input;
  const withGoals = new Set(goals.map(({ goal }) => goal.disciplineId));
  const disciplines = input.disciplines.filter(({ id }) => withGoals.has(id));

  const disciplineByExercise = new Map(
    input.libraryExercises.map(({ id, disciplineId }) => [id, disciplineId]),
  );
  const ratings = new Map<string, Rating>();
  const overall: Rating = { total: 0, count: 0 };
  for (const { exerciseId, total, count } of input.recentRatings) {
    const disciplineId = disciplineByExercise.get(exerciseId ?? "");
    if (!disciplineId) continue;
    const rating = ratings.get(disciplineId) ?? { total: 0, count: 0 };
    rating.total += total;
    rating.count += count;
    ratings.set(disciplineId, rating);
    overall.total += total;
    overall.count += count;
  }
  const lastTraining = new Map(
    input.latestTrainings.map((training) => [
      training.exerciseId,
      {
        completedAt: training.completedAt,
        rating: training.rating,
        successfulAttempts: training.successfulAttempts,
        totalAttempts: training.totalAttempts,
        note: training.note,
      },
    ]),
  );

  const sections: SharedDiscipline[] = disciplines.map((discipline) => {
    const sectionGoals = goals
      .filter(({ goal }) => goal.disciplineId === discipline.id)
      .map(({ status, goal, exercises }) => ({
        id: goal.id,
        name: goal.name,
        status,
        exercises: exercises.map(({ status, exercise }) => ({
          id: exercise.id,
          name: exercise.name,
          status,
          lastTraining: lastTraining.get(exercise.id) ?? null,
        })),
      }));
    return {
      id: discipline.id,
      name: discipline.name,
      goalCount: sectionGoals.length,
      completedGoalCount: sectionGoals.filter(
        ({ status }) => status === "completed",
      ).length,
      averageRating: average(ratings.get(discipline.id)),
      goals: sectionGoals,
    };
  });

  const isOwner = viewerId !== null && viewerId === dog.userId;
  return {
    viewer: { isOwner, dogId: isOwner ? dog.id : null },
    handler: { name: dog.handlerName },
    dog: {
      name: dog.name,
      breed: dog.breed,
      birthDate: dog.birthDate,
      avatarVersion: dog.avatarVersion,
    },
    stats: {
      disciplineCount: sections.length,
      goalCount: sections.reduce((sum, item) => sum + item.goalCount, 0),
      completedGoalCount: sections.reduce(
        (sum, item) => sum + item.completedGoalCount,
        0,
      ),
      averageRating: average(overall),
    },
    disciplines: sections,
  };
}
