ALTER TABLE "exercise_series" ADD COLUMN "dogId" TEXT;

-- Stopped series can be referenced only by an occurrence's undo snapshot.
UPDATE "exercise_series" AS series
SET "dogId" = (
  SELECT occurrence."dogId"
  FROM "scheduled_exercise" AS occurrence
  WHERE occurrence."seriesId" = series."id"
    OR occurrence."undoState"->>'seriesId' = series."id"
    OR occurrence."undoState"->'seriesUndo'->>'id' = series."id"
  LIMIT 1
);

DELETE FROM "exercise_series" WHERE "dogId" IS NULL;
ALTER TABLE "exercise_series" ALTER COLUMN "dogId" SET NOT NULL;
CREATE INDEX "exercise_series_dogId_idx" ON "exercise_series"("dogId");
ALTER TABLE "exercise_series" ADD CONSTRAINT "exercise_series_dogId_fkey"
  FOREIGN KEY ("dogId") REFERENCES "dog"("id") ON DELETE CASCADE ON UPDATE CASCADE;
