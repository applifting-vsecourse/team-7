import { useTranslation } from "react-i18next";

import { czechFrom, pluralForm } from "@/lib/plural";

import type { DisciplineDog } from "@/features/disciplines/api/disciplinesQueryOptions";

export type Totals = { goalTotal: number; exerciseTotal: number };

export function DogProgress({
  dog,
  goalTotal,
  exerciseTotal,
}: Totals & { dog: DisciplineDog }) {
  const { t } = useTranslation();

  return (
    <span className="text-xs leading-5 text-muted">
      {t(($) => $.disciplines.dogProgress, {
        goals: t(($) => $.disciplines.dogGoalsOf[pluralForm(goalTotal)], {
          count: dog.goalCount,
          total: goalTotal,
          from: czechFrom(goalTotal),
        }),
        exercises: t(
          ($) => $.disciplines.dogExercisesOf[pluralForm(exerciseTotal)],
          {
            count: dog.exerciseCount,
            total: exerciseTotal,
            from: czechFrom(exerciseTotal),
          },
        ),
      })}
    </span>
  );
}
