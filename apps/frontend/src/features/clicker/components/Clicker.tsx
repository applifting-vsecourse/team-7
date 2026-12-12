import type { ComponentType } from "react";

import {
  measure,
  type ClickerSession,
  type Measurement,
} from "@/entities/clicker/atoms/clickerAtom";

import { useClickerSession } from "@/features/clicker/hooks/useClickerSession";

import { FullClicker } from "./FullClicker";
import { MinimizedClicker } from "./MinimizedClicker";

type ReviewProps = {
  event: ClickerSession["event"];
  initialMeasurement: Measurement;
  onClose: () => void;
  onSaved: () => void;
  onStartClicker: () => void;
};

export function Clicker({
  ScheduledExerciseDialog,
}: {
  ScheduledExerciseDialog: ComponentType<ReviewProps>;
}) {
  const clicker = useClickerSession();
  const { session, resume, clear, now } = clicker;
  if (!session) return null;
  if (session.view === "review") {
    return (
      <ScheduledExerciseDialog
        key={`${session.event.id}-${session.startedAt}`}
        event={session.event}
        initialMeasurement={measure(session)}
        onClose={resume}
        onSaved={clear}
        onStartClicker={() => undefined}
      />
    );
  }
  const result = measure(session, now);
  if (session.view === "minimized") {
    return (
      <MinimizedClicker session={session} result={result} resume={resume} />
    );
  }
  return <FullClicker {...clicker} session={session} result={result} />;
}
