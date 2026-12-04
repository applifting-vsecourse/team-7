import type { CatalogDiscipline } from "../api/catalogQueryOptions";
import { Flag } from "@gravity-ui/icons";
import { Separator } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { pluralForm } from "@/lib/plural";

export function CatalogDisciplinePreview({
  discipline,
}: {
  discipline: CatalogDiscipline;
}) {
  const { t } = useTranslation();
  const exerciseCount = discipline.goals.reduce(
    (sum, goal) => sum + goal.exercises.length,
    0,
  );

  return (
    <li className="flex min-w-0 flex-col gap-4 rounded-2xl bg-background p-4 shadow-card">
      <div className="flex flex-col gap-1">
        <h3 className="text-xl leading-7 font-semibold tracking-tight">
          {discipline.name}
        </h3>
        <p className="text-sm text-muted">
          {t(
            ($) => $.disciplines.goalCount[pluralForm(discipline.goals.length)],
            {
              count: discipline.goals.length,
            },
          )}
          {" · "}
          {t(($) => $.disciplines.exerciseCount[pluralForm(exerciseCount)], {
            count: exerciseCount,
          })}
        </p>
      </div>
      <Separator variant="secondary" />
      <ul className="flex flex-col gap-3">
        {discipline.goals.map((goal) => (
          <li
            key={goal.name}
            className="flex items-start gap-3 text-sm leading-6"
          >
            <Flag
              className="mt-1 size-4 shrink-0 text-warning"
              aria-hidden="true"
            />
            {goal.name}
          </li>
        ))}
      </ul>
    </li>
  );
}
