export const DogGoalStatus = {
  in_progress: "in_progress",
  paused: "paused",
  completed: "completed",
} as const;

export type DogGoalStatus = (typeof DogGoalStatus)[keyof typeof DogGoalStatus];

export const DogExerciseStatus = {
  in_progress: "in_progress",
  paused: "paused",
  mastered: "mastered",
} as const;

export type DogExerciseStatus =
  (typeof DogExerciseStatus)[keyof typeof DogExerciseStatus];
