import { Breadcrumbs } from "@heroui/react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import type { DogExerciseDetail } from "@/features/dogs/api/dogExerciseQueryOptions";

export function DogExerciseBreadcrumbs({ dog, exercise }: DogExerciseDetail) {
  const { t } = useTranslation();
  const { goal } = exercise;
  return (
    <Breadcrumbs
      aria-label={t(($) => $.disciplines.breadcrumbs)}
      className="max-w-full min-w-0 [&_.breadcrumbs__link]:min-w-0 [&_.breadcrumbs__separator]:shrink-0"
    >
      <Breadcrumbs.Item className="min-w-0 shrink">
        <Link
          to="/dogs/$dogId"
          params={{ dogId: dog.id }}
          className="block max-w-breadcrumb-item truncate"
          title={dog.name}
        >
          {dog.name}
        </Link>
      </Breadcrumbs.Item>
      <Breadcrumbs.Item className="min-w-0 shrink">
        <Link
          to="/dogs/$dogId/disciplines/$disciplineId"
          params={{ dogId: dog.id, disciplineId: goal.discipline.id }}
          className="block max-w-breadcrumb-item truncate"
          title={goal.discipline.name}
        >
          {goal.discipline.name}
        </Link>
      </Breadcrumbs.Item>
      <Breadcrumbs.Item className="min-w-0 shrink">
        <span
          className="block max-w-breadcrumb-item truncate"
          title={exercise.name}
        >
          {exercise.name}
        </span>
      </Breadcrumbs.Item>
    </Breadcrumbs>
  );
}
