import { Accordion } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { czechFrom, pluralForm } from "@/lib/plural";

import { type DisciplineGroup } from "@/features/disciplines/hooks/useDisciplineGroups";
import type { Dog } from "@/features/dogs/api/dogsQueryOptions";
import { DogAvatar } from "@/features/dogs/components/DogAvatar";

/** Area name, "training 2 of 5" (or the count) and who trains something. */
export function GroupTrigger({
  group,
  dogs,
}: {
  group: DisciplineGroup;
  dogs: Dog[];
}) {
  const { t } = useTranslation();
  const trained = group.items.filter((item) => item.dogs.length > 0).length;
  const count = group.items.length;
  const trainers = dogs.filter((dog) =>
    group.items.some((item) => item.dogs.some((ref) => ref.id === dog.id)),
  );
  return (
    <Accordion.Trigger className="gap-3">
      <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3">
        <span className="text-lg leading-7 font-semibold tracking-tight">
          {group.name}
        </span>
        <span className="text-sm leading-6 font-normal text-muted">
          {trained > 0
            ? t(($) => $.disciplines.trainedSummary, {
                trained,
                count,
                from: czechFrom(count),
              })
            : t(($) => $.disciplines.disciplineCount[pluralForm(count)], {
                count,
              })}
        </span>
      </span>
      {trainers.length > 0 && (
        <span className="flex shrink-0 gap-1">
          {trainers.map((dog) => (
            <DogAvatar key={dog.id} dog={dog} className="size-7" />
          ))}
        </span>
      )}
      <Accordion.Indicator />
    </Accordion.Trigger>
  );
}
