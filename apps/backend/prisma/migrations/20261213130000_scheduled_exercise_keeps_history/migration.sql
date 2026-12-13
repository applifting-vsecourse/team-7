-- Training history must survive deleting a library exercise (#155).
-- DropForeignKey
ALTER TABLE "scheduled_exercise" DROP CONSTRAINT "scheduled_exercise_exerciseId_fkey";

-- AddForeignKey
ALTER TABLE "scheduled_exercise" ADD CONSTRAINT "scheduled_exercise_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "exercise"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
