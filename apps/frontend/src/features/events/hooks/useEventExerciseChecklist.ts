import { useAtom } from "jotai";

import type { ScheduledEvent } from "@/entities/event/api/eventsQueryOptions";

import { useSession } from "@/features/auth/hooks/useSession";
import { checkedExerciseStepsAtom } from "@/features/events/atoms/checkedExerciseStepsAtom";
import { withCheckedSteps } from "@/features/events/lib/checkedSteps";

export function useEventExerciseChecklist(
  event: ScheduledEvent,
  canEdit: boolean,
) {
  const { user } = useSession();
  const [checkedSteps, setCheckedSteps] = useAtom(checkedExerciseStepsAtom);
  const checklistKey = `${user?.id ?? ""}:${event.id}`;
  const onCheck =
    user && canEdit
      ? (id: string, checked: boolean) => {
          setCheckedSteps((current) => {
            const ids = new Set(current[checklistKey] ?? []);
            if (checked) ids.add(id);
            else ids.delete(id);
            return withCheckedSteps(
              current,
              checklistKey,
              (event.exercise?.steps ?? []).map((step) => step.id),
              ids,
            );
          });
        }
      : undefined;
  return { checkedIds: checkedSteps[checklistKey] ?? [], onCheck };
}
