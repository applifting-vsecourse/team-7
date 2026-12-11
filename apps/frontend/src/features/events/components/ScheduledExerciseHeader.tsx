import { ChevronRight, CircleCheck } from "@gravity-ui/icons";
import { buttonVariants, Chip, Modal } from "@heroui/react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import type { ScheduledEvent } from "@/features/events/api/eventsQueryOptions";

import { ScheduledExerciseMenu } from "./ScheduledExerciseMenu";

type Props = {
  event: ScheduledEvent;
  mode: "result" | "schedule";
  completed: boolean;
  overdue: boolean;
  busy: boolean;
  onAction: (key: string | number) => void;
};

export function ScheduledExerciseHeader({
  event,
  mode,
  completed,
  overdue,
  busy,
  onAction,
}: Props) {
  const { t } = useTranslation();
  return (
    <Modal.Header className="flex-row items-start justify-between gap-3 pr-8">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <Modal.Heading className="text-2xl font-semibold tracking-tight">
          {mode === "schedule"
            ? t(($) => $.recurrence.editTitle)
            : (event.exercise?.name ?? t(($) => $.lesson.title))}
        </Modal.Heading>
        {mode === "result" && (completed || overdue) && (
          <div className="flex flex-wrap items-center gap-2">
            <Chip
              color={completed ? "success" : "warning"}
              variant="soft"
              size="lg"
            >
              {completed && (
                <CircleCheck className="size-3.5" aria-hidden="true" />
              )}
              <Chip.Label>
                {completed
                  ? t(($) => $.training.completed)
                  : t(($) => $.training.unfinished)}
              </Chip.Label>
            </Chip>
            {completed && event.exercise && (
              <Link
                to="/dogs/$dogId/exercises/$exerciseId"
                params={{
                  dogId: event.dogId,
                  exerciseId: event.exercise.id,
                }}
                className={buttonVariants({
                  variant: "ghost",
                  size: "sm",
                })}
              >
                {t(($) => $.training.detail)}
                <ChevronRight className="size-4" aria-hidden="true" />
              </Link>
            )}
          </div>
        )}
      </div>
      {mode === "result" && (
        <ScheduledExerciseMenu {...{ completed, overdue, busy, onAction }} />
      )}
    </Modal.Header>
  );
}
