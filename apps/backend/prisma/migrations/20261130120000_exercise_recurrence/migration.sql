CREATE TABLE "exercise_series" (
  "id" TEXT NOT NULL,
  "days" INTEGER[] NOT NULL,
  "endType" TEXT NOT NULL,
  "weeks" INTEGER NOT NULL,
  "until" TEXT NOT NULL,
  "timeZone" TEXT NOT NULL,
  "time" TEXT NOT NULL,
  "durationMinutes" INTEGER NOT NULL,
  "startsAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "exercise_series_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "exercise_series_rule_check" CHECK (cardinality("days") >= 1 AND "days" <@ ARRAY[1,2,3,4,5,6,7] AND "weeks" BETWEEN 1 AND 261 AND "endType" IN ('weeks', 'date'))
);
ALTER TABLE "scheduled_exercise" ADD COLUMN "seriesId" TEXT;
CREATE INDEX "scheduled_exercise_seriesId_startsAt_idx" ON "scheduled_exercise"("seriesId", "startsAt");
ALTER TABLE "scheduled_exercise" ADD CONSTRAINT "scheduled_exercise_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "exercise_series"("id") ON DELETE SET NULL ON UPDATE CASCADE;
