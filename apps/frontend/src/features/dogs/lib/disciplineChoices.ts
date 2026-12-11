import type { TFunction } from "i18next";

import { pluralForm } from "@/lib/plural";

import type {
  DisciplineGroup,
  DisciplineItem,
} from "@/features/disciplines/hooks/useDisciplineGroups";
import type { DogProfile } from "@/features/dogs/api/dogProfileQueryOptions";

export const CUSTOM = "custom";

// A ready-made discipline the handler hasn't used yet; copied on Continue.
export const CATALOG = "catalog:";

export type DisciplineOption = {
  value: string;
  name: string;
  description: string;
  isDisabled?: boolean;
};

function goalsSummary(t: TFunction, goals: number, exercises: number) {
  return t(($) => $.disciplines.goalsSummary, {
    goals: t(($) => $.disciplines.goalCount[pluralForm(goals)], {
      count: goals,
    }),
    exercises: t(($) => $.disciplines.exerciseCount[pluralForm(exercises)], {
      count: exercises,
    }),
  });
}

export function disciplineChoices(
  dog: DogProfile,
  disciplineGroups: DisciplineGroup[] | undefined,
  picked: string,
  offerCustom: boolean,
  t: TFunction,
) {
  const isAssigned = (id: string) =>
    dog.disciplines.some((assigned) => assigned.id === id);
  // A ready-made discipline used before is the handler's copy: picking it
  // assigns that copy instead of making another.
  const toDisciplineOption = (item: DisciplineItem): DisciplineOption => {
    const counts = goalsSummary(t, item.goalCount, item.exerciseCount);
    if (!item.id) {
      return {
        value: CATALOG + item.catalogKey,
        name: item.name,
        description: counts,
      };
    }
    const assigned = isAssigned(item.id);
    return {
      value: item.id,
      name: item.name,
      description: assigned
        ? t(($) => $.dogProfile.alreadyAssigned, { name: dog.name })
        : item.goalCount === 0
          ? t(($) => $.disciplines.emptyDiscipline)
          : counts,
      isDisabled: assigned || item.goalCount === 0,
    };
  };
  const groups = (disciplineGroups ?? []).map((group) => ({
    ...group,
    options: group.items.map(toDisciplineOption),
  }));
  const isReady = Boolean(disciplineGroups);
  const isOwn = (option: DisciplineOption) =>
    !option.isDisabled && !option.value.startsWith(CATALOG);
  const enabled = groups
    .flatMap((group) => group.options)
    .filter((option) => !option.isDisabled);
  // The tour starts with the first option picked, as in Figma O5: the
  // handler's own first, else the first ready-made one.
  const firstDisciplineOption = (enabled.find(isOwn) ?? enabled[0])?.value;
  const disciplineId =
    picked || (offerCustom && isReady ? (firstDisciplineOption ?? CUSTOM) : "");
  // Open: groups with something of the handler's to assign, and the pick's.
  const expanded = groups
    .filter((group) =>
      group.options.some(
        (option) => isOwn(option) || option.value === disciplineId,
      ),
    )
    .map((group) => group.key);
  return { groups, isReady, disciplineId, expanded };
}
