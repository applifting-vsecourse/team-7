-- A dog may have the same exercise several times a day, but never twice at
-- the same time (#156).

-- Planned copies scheduled before this rule existed: keep one, soft-delete the
-- rest so the index can be created. Rows stay in the table and completed
-- sessions are not touched. The kept copy is the one with videos, else the
-- oldest; videos are never left on a deleted session.
CREATE TEMP TABLE "duplicate_planned_exercise" AS
SELECT ranked."id", ranked."hasVideos"
FROM (
  SELECT
    session."id",
    EXISTS (
      SELECT 1 FROM "video"
      WHERE "video"."sessionId" = session."id" AND "video"."status" <> 'deleting'
    ) AS "hasVideos",
    row_number() OVER (
      PARTITION BY session."dogId", session."exerciseId", session."startsAt"
      ORDER BY
        EXISTS (
          SELECT 1 FROM "video"
          WHERE "video"."sessionId" = session."id" AND "video"."status" <> 'deleting'
        ) DESC,
        session."createdAt",
        session."id"
    ) AS "rank"
  FROM "scheduled_exercise" AS session
  WHERE session."deletedAt" IS NULL
    AND session."completedAt" IS NULL
    AND session."exerciseId" IS NOT NULL
) AS ranked
WHERE ranked."rank" > 1;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "duplicate_planned_exercise" WHERE "hasVideos") THEN
    RAISE EXCEPTION 'Two planned copies of the same exercise at the same time both have videos; resolve them by hand before migrating (#156)';
  END IF;
END $$;

UPDATE "scheduled_exercise"
SET "deletedAt" = now()
WHERE "id" IN (SELECT "id" FROM "duplicate_planned_exercise");

DROP TABLE "duplicate_planned_exercise";

-- CreateIndex
CREATE UNIQUE INDEX "scheduled_exercise_dog_exercise_starts_at_key" ON "scheduled_exercise"("dogId", "exerciseId", "startsAt") WHERE ("deletedAt" IS NULL AND "completedAt" IS NULL);
