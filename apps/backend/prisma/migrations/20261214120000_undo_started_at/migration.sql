-- Undo expires 24 hours after the change (#155). Snapshots written before
-- the change time was stored start their window now, so in-flight undos keep it.
UPDATE "scheduled_exercise"
SET "undoState" = jsonb_set(
  "undoState",
  '{undoneAt}',
  to_jsonb(to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))
)
WHERE "undoToken" IS NOT NULL
  AND jsonb_typeof("undoState") = 'object'
  AND NOT ("undoState" ? 'undoneAt');
