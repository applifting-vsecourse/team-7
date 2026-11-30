import { useState } from "react";
import type { WelcomeBackData } from "../api/overviewQueryOptions";
import { Sparkles } from "@gravity-ui/icons";
import { Alert, Button } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { ScheduleExerciseDialog } from "@/features/events/components/ScheduleExerciseDialog";

/**
 * US-013: after a pause, a welcome without a word about how long it was, and
 * one exercise to start with. The API stops sending it after a new training.
 */
export function WelcomeBack({ welcome }: { welcome: WelcomeBackData }) {
  const { t } = useTranslation();
  // The day the dialog opened for; null while it is closed.
  const [scheduling, setScheduling] = useState<Date | null>(null);
  const { dog, exercise, lastResult } = welcome;
  return (
    <>
      <Alert status="accent" className="glow animate-enter">
        <Alert.Indicator>
          <Sparkles className="size-5 animate-pop" aria-hidden="true" />
        </Alert.Indicator>
        <Alert.Content className="gap-2">
          <Alert.Title>
            {t(($) => $.welcomeBack.title, { dog: dog.name })}
          </Alert.Title>
          <Alert.Description>
            {welcome.easier
              ? t(($) => $.welcomeBack.easier, {
                  dog: dog.name,
                  exercise: exercise.name,
                })
              : lastResult
                ? t(($) => $.welcomeBack.lastResult, {
                    exercise: exercise.name,
                    ...lastResult,
                  })
                : t(($) => $.welcomeBack.last, { exercise: exercise.name })}
          </Alert.Description>
          <Button
            size="sm"
            variant="secondary"
            className="self-start"
            aria-label={t(($) => $.welcomeBack.scheduleFor, {
              exercise: exercise.name,
            })}
            onPress={() => setScheduling(new Date())}
          >
            {t(($) => $.welcomeBack.schedule)}
          </Button>
        </Alert.Content>
      </Alert>
      {scheduling && (
        <ScheduleExerciseDialog
          date={scheduling}
          initialDogId={dog.id}
          initialExerciseId={exercise.id}
          onClose={() => setScheduling(null)}
        />
      )}
    </>
  );
}
