import { Flag } from "@gravity-ui/icons";
import { Separator } from "@heroui/react";
import { useTranslation } from "react-i18next";

import type { CatalogDiscipline } from "@/entities/catalog/api/catalogQueryOptions";
import { pluralForm } from "@/lib/plural";

/** Read-only card of a catalog discipline: name, goal and exercise counts, goals. */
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
    <article className="flex flex-col gap-4 rounded-2xl bg-background p-4 shadow-card">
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
    </article>
  );
}
