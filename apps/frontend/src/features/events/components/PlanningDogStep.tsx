import { Plus } from "@gravity-ui/icons";
import { Button, Radio, RadioGroup } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { pluralForm } from "@/lib/plural";

import { DogAvatar } from "@/features/dogs/components/DogAvatar";
import { QueryFeedback } from "@/features/dogs/components/QueryFeedback";
import { dogAge } from "@/features/dogs/lib/dogAge";
import type { useScheduleExerciseDialog } from "@/features/events/hooks/useScheduleExerciseDialog";

type Props = Pick<
  ReturnType<typeof useScheduleExerciseDialog>,
  "dogs" | "dogId" | "selectDog" | "addDog"
>;

export function PlanningDogStep({ dogs, dogId, selectDog, addDog }: Props) {
  const { t } = useTranslation();
  return (
    <>
      <QueryFeedback query={dogs} />
      {dogs.isSuccess && dogs.data.length === 0 && (
        <div className="flex animate-enter flex-col items-start gap-3">
          <p className="text-sm text-muted">{t(($) => $.planning.noDogs)}</p>
          <Button variant="secondary" onPress={addDog}>
            <Plus className="size-4" aria-hidden="true" />
            {t(($) => $.navigation.addDog)}
          </Button>
        </div>
      )}
      {/* Only behind the Free "choose your dog" dialog (M13). */}
      {dogs.isSuccess &&
        dogs.data.length > 0 &&
        dogs.data.every((item) => item.locked) && (
          <p className="text-sm text-muted">
            {t(($) => $.planning.allDogsLocked)}
          </p>
        )}
      <RadioGroup
        aria-label={t(($) => $.planning.dog)}
        value={dogId}
        onChange={selectDog}
        className="gap-2"
      >
        {dogs.data
          ?.filter((item) => !item.locked)
          .map((item) => {
            const age = dogAge(item.birthDate);
            const ageText = age
              ? t(
                  ($) =>
                    age.unit === "years"
                      ? $.dogs.ageYears[pluralForm(age.count)]
                      : $.dogs.ageMonths[pluralForm(age.count)],
                  { count: age.count },
                )
              : null;
            return (
              <Radio key={item.id} value={item.id} className="w-full">
                <Radio.Content className="w-full cursor-pointer gap-3 rounded-3xl bg-surface p-4 shadow-card data-[selected=true]:bg-default">
                  <Radio.Control>
                    <Radio.Indicator />
                  </Radio.Control>
                  <DogAvatar dog={item} />
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="text-sm font-medium">{item.name}</span>
                    <span className="text-xs text-muted">
                      {[item.breed, ageText].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                </Radio.Content>
              </Radio>
            );
          })}
      </RadioGroup>
    </>
  );
}
