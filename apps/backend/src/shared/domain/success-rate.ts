/** Calculate weighted success from individual results or grouped totals. */
export function successRate(
  entries: {
    successfulAttempts?: number | null;
    totalAttempts?: number | null;
  }[],
): number | null {
  let successful = 0;
  let attempts = 0;
  for (const { successfulAttempts, totalAttempts } of entries) {
    if (
      successfulAttempts == null ||
      totalAttempts == null ||
      totalAttempts <= 0
    )
      continue;
    successful += successfulAttempts;
    attempts += totalAttempts;
  }
  return attempts ? successful / attempts : null;
}
