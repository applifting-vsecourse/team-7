import { Alert } from "@heroui/react";
import { format, parseISO } from "date-fns";
import { useTranslation } from "react-i18next";

import type { ScheduledEvent } from "@/entities/event/api/eventsQueryOptions";

import type { useEventRescheduleForm } from "@/features/events/hooks/useEventRescheduleForm";

import { RepeatFields } from "./RepeatFields";
import { ScheduleFields } from "./ScheduleFields";

type Props = ReturnType<typeof useEventRescheduleForm> & {
  event: ScheduledEvent;
  today: Date;
  busy: boolean;
};

export function EventRescheduleFields({
  event,
  today,
  busy,
  schedule,
  row,
  ruleChanged,
  occurrences,
}: Props) {
  const { t, i18n } = useTranslation();
  const dateFormat = new Intl.DateTimeFormat(i18n.resolvedLanguage ?? "cs", {
    weekday: "short",
    day: "numeric",
    month: "numeric",
  });
  const last = occurrences.at(-1);
  const summary =
    ruleChanged && row.repeat && last
      ? t(($) => $.recurrence.ruleImpact, {
          count: Math.max(0, occurrences.length - 1),
          last: dateFormat.format(parseISO(last)),
        })
      : event.series && !ruleChanged
        ? t(($) => $.recurrence.summary, {
            count: event.seriesRemainingCount ?? occurrences.length,
            last: dateFormat.format(
              parseISO(event.seriesLastAt ?? event.series.until),
            ),
          })
        : undefined;
  return (
    <div className="flex flex-col gap-5">
      <ScheduleFields
        control={schedule.control}
        index={0}
        isDisabled={busy}
        minDate={format(today, "yyyy-MM-dd")}
      />
      <RepeatFields
        control={schedule.control}
        index={0}
        isDisabled={busy}
        summary={summary}
        firstOccurrence={!event.seriesId}
      />
      {event.seriesId && !row.repeat && (
        <Alert status="warning">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{t(($) => $.recurrence.stopWarning)}</Alert.Title>
          </Alert.Content>
        </Alert>
      )}
    </div>
  );
}
