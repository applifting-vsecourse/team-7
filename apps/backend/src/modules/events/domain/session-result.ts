import type { RepeatInput } from "@/shared/domain/recurrence";

export type SessionResultInput = {
  rating?: number;
  note?: string;
  successfulAttempts?: number | null;
  totalAttempts?: number | null;
  elapsedSeconds?: number | null;
};

const isCount = (value: unknown) =>
  typeof value === "number" && Number.isInteger(value) && value >= 0;

/**
 * Why a result cannot be saved for a session of `kind`, or undefined when it
 * can. Measurements come all together or are all cleared with null; a lesson
 * is only marked done; an exercise always carries its rating.
 */
export function sessionResultError(
  kind: "exercise" | "lesson",
  result: SessionResultInput,
): string | undefined {
  const lesson = kind === "lesson";
  const measurement = [
    result.successfulAttempts,
    result.totalAttempts,
    result.elapsedSeconds,
  ];
  if (
    hasMeasurement(result) &&
    (lesson ||
      !(
        measurement.every((value) => value === null) ||
        measurement.every(isCount)
      ))
  )
    return "Provide all measurement fields together";
  if (
    typeof result.successfulAttempts === "number" &&
    result.successfulAttempts > result.totalAttempts!
  )
    return "Successful attempts cannot exceed total attempts";
  if (lesson && (result.rating !== undefined || result.note !== undefined))
    return "A lesson has no rating or note";
  if (!lesson && result.rating === undefined)
    return "Rate the exercise from 1 to 5";
  return undefined;
}

export const hasMeasurement = (result: SessionResultInput) =>
  [result.successfulAttempts, result.totalAttempts, result.elapsedSeconds].some(
    (value) => value !== undefined,
  );

const sortedDays = (days: readonly number[]) =>
  [...days].sort((a, b) => a - b).join();

/**
 * Whether moving a session changes its repeat rule. `repeat` undefined keeps
 * the rule, null removes it; `series` is the session's current rule, if any.
 */
export function repeatRuleChanged(
  repeat: RepeatInput | null | undefined,
  series: {
    days: readonly number[];
    endType: string;
    weeks: number;
    until: string;
  } | null,
): boolean {
  if (repeat === undefined) return false;
  if (repeat === null) return series !== null;
  return (
    !series ||
    sortedDays(repeat.days) !== sortedDays(series.days) ||
    repeat.endType !== series.endType ||
    (repeat.endType === "weeks"
      ? repeat.weeks !== series.weeks
      : repeat.until !== series.until)
  );
}
