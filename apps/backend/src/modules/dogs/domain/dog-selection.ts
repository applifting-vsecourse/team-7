import type {
  DogExerciseStatus,
  DogGoalStatus,
} from "@/shared/domain/dog-training-status";
import type { LibraryExercise, LibraryGoal } from "@/shared/domain/library";

export type DogGoalSelection = {
  goalId: string;
  exerciseIds: string[];
};

export type DogDisciplineAssignment = {
  dogId: string;
  disciplineId: string;
  createdAt: Date;
};

export type DogGoalAssignment = {
  dogId: string;
  goalId: string;
  goal: LibraryGoal;
  status: DogGoalStatus;
  completedAt: Date | null;
  createdAt: Date;
  exercises: DogExerciseAssignment[];
};

export type DogExerciseAssignment = {
  dogId: string;
  goalId: string;
  exerciseId: string;
  exercise: LibraryExercise;
  status: DogExerciseStatus;
  createdAt: Date;
};

export type DogDisciplineSelection = { goals: DogGoalAssignment[] };
