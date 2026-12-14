-- Undo expires 24 hours after the change (#155). Snapshots written before the
-- change time was stored get one: a deletion keeps its own time, a cleared
-- result (no other trace of when it happened) starts its window at deploy.
-- Snapshots written between this migration and the new code going live carry
-- undoneAt already, so the gap needs no extra handling.
UPDATE "scheduled_exercise"
SET "undoState" = jsonb_set(
  "undoState",
  '{undoneAt}',
  to_jsonb(to_char(COALESCE("deletedAt", now() AT TIME ZONE 'UTC'), 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))
)
WHERE "undoToken" IS NOT NULL
  AND jsonb_typeof("undoState") = 'object'
  AND NOT ("undoState" ? 'undoneAt');
