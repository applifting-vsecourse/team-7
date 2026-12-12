/**
 * Where a dragged step lands, as an index for `move(from, to)`. The drop
 * target is the row the indicator sits before or after; the dragged row's own
 * slot is removed first, so dropping below it shifts the index up by one.
 */
export function stepDropIndex(
  from: number,
  targetIndex: number,
  dropPosition: "before" | "after" | "on",
  count: number,
): number {
  const insertion = targetIndex + (dropPosition === "after" ? 1 : 0);
  const to = insertion - (from < insertion ? 1 : 0);
  return Math.min(count - 1, Math.max(0, to));
}
