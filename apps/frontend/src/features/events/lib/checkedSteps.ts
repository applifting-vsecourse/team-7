/** How many scheduled exercises keep their checklist on this device. */
export const MAX_CHECKLISTS = 50;

/**
 * Stores one scheduled exercise's checked step IDs (in step order) and keeps
 * the record bounded: the changed checklist moves to the end, an empty one is
 * dropped and the oldest ones beyond the limit go. Checklists of deleted or
 * long-finished trainings would otherwise stay in storage forever.
 */
export function withCheckedSteps(
  current: Record<string, string[]>,
  key: string,
  stepIds: string[],
  checkedIds: ReadonlySet<string>,
): Record<string, string[]> {
  const { [key]: _previous, ...rest } = current;
  const ids = stepIds.filter((id) => checkedIds.has(id));
  const entries = Object.entries(rest);
  if (ids.length > 0) entries.push([key, ids]);
  return Object.fromEntries(entries.slice(-MAX_CHECKLISTS));
}
