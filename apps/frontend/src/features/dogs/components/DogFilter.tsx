import type { ReactNode } from "react";
import { ChevronDown } from "@gravity-ui/icons";
import {
  Button,
  Checkbox,
  Drawer,
  Separator,
  useMediaQuery,
} from "@heroui/react";
import { useAtom } from "jotai";
import { useTranslation } from "react-i18next";

import { pluralForm } from "@/lib/plural";
import { cn } from "@/lib/utils";

import { useSession } from "@/features/auth/hooks/useSession";
import { selectedDogIdsAtom } from "@/features/dogs/atoms/selectedDogIdsAtom";
import { useDogs } from "@/features/dogs/hooks/useDogs";

import { DogAvatar } from "./DogAvatar";

export function DogFilter() {
  const { t } = useTranslation();
  const { user } = useSession();
  const { data: allDogs, isPending, isError, refetch } = useDogs(user?.id);
  const [selectedDogIds, setSelectedDogIds] = useAtom(selectedDogIdsAtom);
  const isMobile = useMediaQuery("(max-width: 767px)");

  if (!user) return null;

  if (isPending) {
    return (
      <p role="status" className="text-sm text-muted">
        {t(($) => $.dogs.loading)}
      </p>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <p role="alert" className="text-sm text-danger">
          {t(($) => $.dogs.loadError)}
        </p>
        <Button variant="secondary" onPress={() => void refetch()}>
          {t(($) => $.dogs.retry)}
        </Button>
      </div>
    );
  }

  const dogs = allDogs.filter((dog) => !dog.locked);
  if (dogs.length === 0) {
    return <p className="text-sm text-muted">{t(($) => $.dogs.filterEmpty)}</p>;
  }

  const selected = selectedDogIds ?? dogs.map((dog) => dog.id);
  const allSelected = dogs.every((dog) => selected.includes(dog.id));
  // Back to "all" once every dog is checked, so dogs added later are included.
  const select = (ids: string[]) =>
    setSelectedDogIds(dogs.every((dog) => ids.includes(dog.id)) ? null : ids);

  const options = (
    <>
      <FilterOption
        fullWidth
        isSelected={allSelected}
        isIndeterminate={
          !allSelected && dogs.some((dog) => selected.includes(dog.id))
        }
        onChange={(checked) => setSelectedDogIds(checked ? null : [])}
      >
        {t(($) => $.dogs.all)}
      </FilterOption>
      {dogs.map((dog) => (
        <FilterOption
          key={dog.id}
          fullWidth
          isSelected={selected.includes(dog.id)}
          onChange={(checked) =>
            select(
              checked
                ? [...selected.filter((id) => id !== dog.id), dog.id]
                : selected.filter((id) => id !== dog.id),
            )
          }
        >
          <DogAvatar dog={dog} />
          <span className="min-w-0">{dog.name}</span>
        </FilterOption>
      ))}
    </>
  );

  // Phones: one button saying what is selected, the choice in a bottom
  // drawer, so the filter takes one row however many dogs there are.
  if (isMobile) {
    // A single dog has nothing to filter.
    if (dogs.length < 2) return null;
    const chosen = dogs.filter((dog) => selected.includes(dog.id));
    const summary = allSelected
      ? t(($) => $.dogs.allDogs)
      : chosen.length === 0
        ? t(($) => $.dogs.noDog)
        : chosen.length <= 2
          ? chosen.map((dog) => dog.name).join(", ")
          : t(($) => $.dogs.dogCount[pluralForm(chosen.length)], {
              count: chosen.length,
            });
    return (
      <Drawer>
        <Button
          variant="tertiary"
          className="w-fit max-w-full min-w-0"
          aria-label={t(($) => $.dogs.filterButton, { selection: summary })}
        >
          <span className="truncate">{summary}</span>
          <ChevronDown className="size-4 shrink-0" aria-hidden="true" />
        </Button>
        <Drawer.Backdrop>
          <Drawer.Content placement="bottom">
            <Drawer.Dialog
              aria-label={t(($) => $.dogs.filterLabel)}
              className="gap-4 rounded-t-3xl p-4"
            >
              <Drawer.Header className="flex-row items-center justify-between">
                <Drawer.Heading className="text-xl leading-7 font-semibold tracking-tight">
                  {t(($) => $.dogs.filterLabel)}
                </Drawer.Heading>
                <span className="text-sm leading-6 text-muted">
                  {t(($) => $.dogs.selectedCount, {
                    count: chosen.length,
                    total: dogs.length,
                  })}
                </span>
              </Drawer.Header>
              <Drawer.Body>
                <div
                  role="group"
                  aria-label={t(($) => $.dogs.filterLabel)}
                  className="flex flex-col gap-2"
                >
                  {options}
                </div>
              </Drawer.Body>
              <Drawer.Footer>
                <Button slot="close" className="w-full">
                  {t(($) => $.dogs.filterDone)}
                </Button>
              </Drawer.Footer>
            </Drawer.Dialog>
          </Drawer.Content>
        </Drawer.Backdrop>
      </Drawer>
    );
  }

  return (
    <div
      role="group"
      aria-label={t(($) => $.dogs.filterLabel)}
      className="flex flex-wrap items-center gap-3 py-1"
    >
      <FilterOption
        isSelected={allSelected}
        isIndeterminate={
          !allSelected && dogs.some((dog) => selected.includes(dog.id))
        }
        onChange={(checked) => setSelectedDogIds(checked ? null : [])}
      >
        {t(($) => $.dogs.all)}
      </FilterOption>
      <Separator orientation="vertical" className="h-12 shrink-0" />
      {dogs.map((dog) => (
        <FilterOption
          key={dog.id}
          isSelected={selected.includes(dog.id)}
          onChange={(checked) =>
            select(
              checked
                ? [...selected.filter((id) => id !== dog.id), dog.id]
                : selected.filter((id) => id !== dog.id),
            )
          }
        >
          <DogAvatar dog={dog} />
          <span className="min-w-0">{dog.name}</span>
        </FilterOption>
      ))}
    </div>
  );
}

function FilterOption({
  children,
  isSelected,
  isIndeterminate = false,
  fullWidth = false,
  onChange,
}: {
  children: ReactNode;
  isSelected: boolean;
  isIndeterminate?: boolean;
  /** One option per row, as in the phone's drawer. */
  fullWidth?: boolean;
  onChange: (selected: boolean) => void;
}) {
  return (
    <Checkbox
      isSelected={isSelected}
      isIndeterminate={isIndeterminate}
      onChange={onChange}
      className={cn("max-w-full", fullWidth && "w-full")}
    >
      <Checkbox.Content
        className={cn(
          "min-h-12 max-w-full interactive-lift cursor-pointer gap-3 rounded-3xl bg-surface-secondary px-3 py-1 text-sm leading-6 font-medium data-[indeterminate=true]:bg-accent-soft data-[selected=true]:bg-accent-soft",
          fullWidth && "w-full",
        )}
      >
        {children}
        <Checkbox.Control className={cn(fullWidth && "ml-auto")}>
          <Checkbox.Indicator />
        </Checkbox.Control>
      </Checkbox.Content>
    </Checkbox>
  );
}
