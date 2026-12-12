-- A dog may have the same exercise several times a day, but never twice at
-- the same time (#156), whether planned or completed.

-- Copies scheduled before this rule existed: per time slot keep the completed
-- one, else the one with videos, else the oldest. Of the rest, copies with
-- nothing recorded are soft-deleted (rows stay in the table). Copies with a
-- result or videos are never hidden: they move by one second per copy, which
-- the minute-precise UI still shows at the same time.
CREATE TEMP TABLE "duplicate_exercise_time" AS
SELECT ranked."id", ranked."recorded", ranked."rank"
FROM (
  SELECT
    session."id",
    session."completedAt" IS NOT NULL OR has_videos."value" AS "recorded",
    row_number() OVER (
      PARTITION BY session."dogId", session."exerciseId", session."startsAt"
      ORDER BY
        session."completedAt" IS NOT NULL DESC,
        has_videos."value" DESC,
        session."createdAt",
        session."id"
    ) AS "rank"
  FROM "scheduled_exercise" AS session
  CROSS JOIN LATERAL (
    SELECT EXISTS (
      SELECT 1 FROM "video"
      WHERE "video"."sessionId" = session."id" AND "video"."status" <> 'deleting'
    ) AS "value"
  ) AS has_videos
  WHERE session."deletedAt" IS NULL
    AND session."exerciseId" IS NOT NULL
) AS ranked
WHERE ranked."rank" > 1;

UPDATE "scheduled_exercise"
SET "deletedAt" = now()
WHERE "id" IN (SELECT "id" FROM "duplicate_exercise_time" WHERE NOT "recorded");

UPDATE "scheduled_exercise" AS session
SET "startsAt" = session."startsAt" + make_interval(secs => duplicate."rank" - 1)
FROM "duplicate_exercise_time" AS duplicate
WHERE session."id" = duplicate."id" AND duplicate."recorded";

DROP TABLE "duplicate_exercise_time";

-- CreateIndex
CREATE UNIQUE INDEX "scheduled_exercise_dog_exercise_starts_at_key" ON "scheduled_exercise"("dogId", "exerciseId", "startsAt") WHERE ("deletedAt" IS NULL);
