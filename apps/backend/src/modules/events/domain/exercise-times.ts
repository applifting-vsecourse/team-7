/**
 * A dog may have the same exercise several times a day, but never twice at
 * the same time (#156). Returns the first of `dates` that is already taken or
 * repeats an earlier date, or undefined when every date is free.
 */
export function firstTakenTime(
  dates: readonly Date[],
  taken: readonly Date[],
): Date | undefined {
  const times = new Set(taken.map((date) => date.getTime()));
  for (const date of dates) {
    if (times.has(date.getTime())) return date;
    times.add(date.getTime());
  }
  return undefined;
}
