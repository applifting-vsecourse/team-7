import type { ExerciseStatus } from "../schemas/statusSchema";

type Measured = {
  successfulAttempts?: number | null;
  totalAttempts?: number | null;
};

/** US-008: the last 3 measured sessions (oldest first) each reached 80 %. */
export function masteryReady(
  measured: Measured[],
  sessions = 3,
  threshold = 0.8,
) {
  const last = measured.slice(-sessions);
  return (
    last.length === sessions &&
    last.every(
      ({ successfulAttempts, totalAttempts }) =>
        (successfulAttempts ?? 0) / totalAttempts! >= threshold,
    )
  );
}

/** US-008: every exercise that isn't paused is mastered, and there is one. */
export function goalReady(exercises: { status: ExerciseStatus }[]) {
  const active = exercises.filter(({ status }) => status !== "paused");
  return (
    active.length > 0 && active.every(({ status }) => status === "mastered")
  );
}
