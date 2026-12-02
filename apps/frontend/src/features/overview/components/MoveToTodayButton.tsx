import { ArrowRightToLine } from "@gravity-ui/icons";
import { Button } from "@heroui/react";
import { useTranslation } from "react-i18next";

import type { EventProps } from "@/features/events/components/Event";
import { useMoveEvent } from "@/features/events/hooks/useMoveEvent";

/** US-019: a light action in an overdue tile that reschedules it for today. */
export function MoveToTodayButton({
  event,
  today,
}: {
  event: EventProps & { id: string };
  today: string;
}) {
  const { t } = useTranslation();
  const move = useMoveEvent();
  return (
    <Button
      size="sm"
      variant="ghost"
      className="h-6 gap-1 px-2 text-xs text-accent-soft-foreground"
      aria-label={t(($) => $.overview.unfinished.moveTodayFor, {
        name: event.exercise ?? "",
      })}
      isPending={move.isPending}
      onPress={() =>
        move.mutate({
          id: event.id,
          startsAt: new Date(`${today}T${event.time}:00`),
          durationMinutes: event.durationMinutes,
        })
      }
    >
      <ArrowRightToLine className="size-3.5" aria-hidden="true" />
      {t(($) => $.overview.unfinished.moveToday)}
    </Button>
  );
}
