import { ChevronUp, Stopwatch } from "@gravity-ui/icons";
import { Button } from "@heroui/react";
import { useTranslation } from "react-i18next";

import {
  formatTimer,
  type ClickerSession,
  type Measurement,
} from "@/entities/clicker/atoms/clickerAtom";

type Props = {
  session: ClickerSession;
  result: Measurement;
  resume: () => void;
};

export function MinimizedClicker({ session, result, resume }: Props) {
  const { t } = useTranslation();
  return (
    <div className="pointer-events-none fixed inset-x-2 bottom-2 z-50 flex justify-center md:bottom-6">
      <Button
        className="pointer-events-auto h-auto min-h-19 w-full max-w-120 justify-start gap-3 px-4 py-3 text-left"
        onPress={resume}
        aria-label={t(($) => $.clicker.resume)}
      >
        <Stopwatch className="size-5 shrink-0" aria-hidden="true" />
        <span className="flex min-w-0 flex-1 flex-col whitespace-normal">
          <span className="font-semibold">{session.event.exercise?.name}</span>
          <span className="text-sm font-normal">
            {t(($) => $.clicker.barSummary, {
              dog: session.event.dog.name,
              successful: result.successfulAttempts,
              total: result.totalAttempts,
            })}
          </span>
        </span>
        <span className="text-xl tabular-nums">
          {formatTimer(result.elapsedSeconds)}
        </span>
        <ChevronUp className="size-5 shrink-0" aria-hidden="true" />
      </Button>
    </div>
  );
}
