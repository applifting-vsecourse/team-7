import type {
  DogExerciseStatus,
  DogGoalStatus,
} from "@/generated/prisma/client";
import type { ExerciseStep } from "@/shared/domain/exercise-steps";

// Response shapes of the sharing endpoints. The public ones are a whitelist:
// the services map every field explicitly, so a field added to a Prisma
// select never reaches anonymous visitors unless it is added here too.
// The DTO classes implement these types for Swagger.

export type DogShare = { token: string; createdAt: Date };
export type DogShareState = { share: DogShare | null };

export type SharedLastTraining = {
  completedAt: Date;
  rating: number | null;
  successfulAttempts: number | null;
  totalAttempts: number | null;
  note: string | null;
};

export type SharedExercise = {
  id: string;
  name: string;
  status: DogExerciseStatus;
  lastTraining: SharedLastTraining | null;
};

export type SharedGoal = {
  id: string;
  name: string;
  status: DogGoalStatus;
  exercises: SharedExercise[];
};

export type SharedDiscipline = {
  id: string;
  name: string;
  goalCount: number;
  completedGoalCount: number;
  averageRating: number | null;
  goals: SharedGoal[];
};

export type SharedDog = {
  viewer: { isOwner: boolean; dogId: string | null };
  handler: { name: string };
  dog: {
    name: string;
    breed: string | null;
    birthDate: Date | null;
    avatarVersion: string | null;
  };
  stats: {
    disciplineCount: number;
    goalCount: number;
    completedGoalCount: number;
    averageRating: number | null;
  };
  disciplines: SharedDiscipline[];
};

type Named = { id: string; name: string };

export type SharedExerciseInfo = Named & {
  procedure: string | null;
  steps: ExerciseStep[];
  goal: Named & { discipline: Named };
};

export type SharedTraining = {
  id: string;
  kind: "exercise";
  dogId: string;
  exerciseId: string;
  startsAt: Date;
  durationMinutes: number;
  rating: number | null;
  successfulAttempts: number | null;
  totalAttempts: number | null;
  elapsedSeconds: number | null;
  note: string | null;
  completedAt: Date;
  dog: Named & { avatarVersion: string | null };
  exercise: SharedExerciseInfo;
  paused: boolean;
  hasVideo: false;
};

/** Same shape as the owner's exercise detail; videos are never included. */
export type SharedExerciseDetail = {
  dog: Named & { avatarVersion: string | null; archivedAt: Date | null };
  exercise: SharedExerciseInfo & {
    assigned: boolean;
    status: DogExerciseStatus;
    goalStatus: DogGoalStatus;
  };
  events: SharedTraining[];
};
