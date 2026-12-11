import { CircleCheck, Play, Stopwatch, TrashBin } from "@gravity-ui/icons";
import { Button } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { formatTimer } from "@/features/clicker/atoms/clickerAtom";
import { DogStat } from "@/features/dogs/components/DogStat";
import type { useScheduledExerciseResult } from "@/features/events/hooks/useScheduledExerciseResult";

type Props = Pick<
  ReturnType<typeof useScheduledExerciseResult>,
  "activeClicker" | "clickerBlocked" | "measurement"
> & {
  busy: boolean;
  completed: boolean;
  startClicker: () => void;
  removeMeasurement: () => void;
};

export function ScheduledExerciseClicker({
  activeClicker,
  clickerBlocked,
  measurement,
  busy,
  completed,
  startClicker,
  removeMeasurement,
}: Props) {
  const { t } = useTranslation();
  return (
    <section
      className="flex flex-col gap-2"
      aria-label={t(($) => $.clicker.result)}
    >
      {measurement ? (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="font-medium tracking-tight">
              {t(($) => $.clicker.result)}
            </h3>
            {/* A completed training only shows its measurement. */}
            {!completed && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                isDisabled={busy || clickerBlocked}
                onPress={startClicker}
              >
                <Play className="size-4" aria-hidden="true" />
                {t(($) => $.clicker.restart)}
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              isIconOnly
              isDisabled={busy}
              aria-label={t(($) => $.clicker.deleteResult)}
              onPress={removeMeasurement}
            >
              <TrashBin className="size-4" aria-hidden="true" />
            </Button>
          </div>
          <div className="flex flex-wrap gap-8">
            <DogStat
              icon={CircleCheck}
              tone="success"
              value={t(($) => $.clicker.counts, {
                successful: measurement.successfulAttempts,
                total: measurement.totalAttempts,
              })}
              label={t(($) => $.clicker.successfulAttempts)}
            />
            <DogStat
              icon={Stopwatch}
              value={formatTimer(measurement.elapsedSeconds)}
              label={t(($) => $.clicker.time)}
            />
          </div>
        </>
      ) : (
        <>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="w-full self-start sm:w-auto"
            isDisabled={busy || clickerBlocked}
            onPress={startClicker}
          >
            <Play className="size-4" aria-hidden="true" />
            {t(($) => $.clicker.start)}
          </Button>
          <p className="text-sm">
            {clickerBlocked
              ? t(($) => $.clicker.alreadyRunning, {
                  exercise: activeClicker?.event.exercise?.name,
                  dog: activeClicker?.event.dog.name,
                })
              : t(($) => $.clicker.startDescription)}
          </p>
        </>
      )}
    </section>
  );
}
