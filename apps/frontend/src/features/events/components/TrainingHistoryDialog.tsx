import { CircleCheck, Stopwatch } from "@gravity-ui/icons";
import { Chip, Modal } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { ExerciseSteps } from "@/components/ExerciseSteps";
import { RatingStars } from "@/components/RatingStars";
import { formatTimer } from "@/entities/clicker/atoms/clickerAtom";
import { DogStat } from "@/entities/dog/components/DogStat";
import type { ScheduledEvent } from "@/entities/event/api/eventsQueryOptions";
import { transitionName } from "@/lib/utils";

import { ExerciseVideos } from "@/features/events/videos/components/ExerciseVideos";

import { ExerciseProcedure } from "./ExerciseProcedure";
import { TrainingMeta } from "./TrainingMeta";

/** History is intentionally read-only, unlike calendar training actions. */
export function TrainingHistoryDialog({
  event,
  onClose,
}: {
  event: ScheduledEvent;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Modal.Backdrop
      isOpen
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Modal.Container size="lg" scroll="outside" className="grow-from-trigger">
        <Modal.Dialog
          className="bg-background sm:max-w-160"
          style={transitionName("event", event.id)}
        >
          <Modal.CloseTrigger aria-label={t(($) => $.dogProfile.close)} />
          <Modal.Header className="flex-col gap-2">
            <Modal.Heading className="text-2xl font-semibold tracking-tight">
              {/* Only an exercise has a history; lessons never reach this dialog. */}
              {event.exercise?.name}
            </Modal.Heading>
            <Chip size="sm" color={event.completedAt ? "success" : "warning"}>
              {event.completedAt && (
                <CircleCheck aria-hidden="true" className="size-3" />
              )}
              <Chip.Label>
                {event.completedAt
                  ? t(($) => $.training.completed)
                  : t(($) => $.training.unfinished)}
              </Chip.Label>
            </Chip>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-8">
            <TrainingMeta event={event} />
            {event.exercise?.procedure?.trim() && (
              <ExerciseProcedure text={event.exercise.procedure} />
            )}
            <ExerciseSteps steps={event.exercise?.steps} />
            {event.elapsedSeconds != null &&
              event.successfulAttempts != null &&
              event.totalAttempts != null && (
                <div className="flex flex-wrap gap-8">
                  <DogStat
                    icon={CircleCheck}
                    tone="success"
                    value={t(($) => $.clicker.counts, {
                      successful: event.successfulAttempts,
                      total: event.totalAttempts,
                    })}
                    label={t(($) => $.clicker.successfulAttempts)}
                  />
                  <DogStat
                    icon={Stopwatch}
                    value={formatTimer(event.elapsedSeconds)}
                    label={t(($) => $.clicker.time)}
                  />
                </div>
              )}
            {event.rating !== null && (
              <div className="flex flex-col gap-2">
                <p className="text-sm">{t(($) => $.training.rating)}</p>
                <RatingStars rating={event.rating} />
              </div>
            )}
            <div className="flex flex-col gap-2">
              <p className="text-sm">{t(($) => $.training.note)}</p>
              <p className="text-sm leading-6 whitespace-pre-wrap">
                {event.note || t(($) => $.exerciseDetail.noNote)}
              </p>
            </div>
            {/* Figma V7: a history tile showing "Video" opens its player here. */}
            {event.completedAt && event.hasVideo && (
              <ExerciseVideos
                dogId={event.dogId}
                sessionId={event.id}
                tileHasVideo={event.hasVideo}
                readOnly
              />
            )}
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
