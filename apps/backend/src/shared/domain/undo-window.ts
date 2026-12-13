/** How long a delete, a cleared result or a move can be undone. */
export const UNDO_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * Whether the undo of a scheduled exercise has expired. The snapshot keeps
 * when the change happened (`undoneAt`); older snapshots fall back to the
 * deletion time, and without either the undo counts as expired.
 */
export function undoExpired(
  undoState: unknown,
  deletedAt: Date | null,
  now = new Date(),
): boolean {
  const at = (undoState as { undoneAt?: unknown } | null)?.undoneAt;
  const since = typeof at === "string" ? new Date(at) : deletedAt;
  return (
    !since ||
    Number.isNaN(since.getTime()) ||
    now.getTime() - since.getTime() > UNDO_WINDOW_MS
  );
}
