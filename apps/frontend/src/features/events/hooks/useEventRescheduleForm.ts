import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";

import type { ScheduledEvent } from "@/features/events/api/eventsQueryOptions";
import {
  eventScheduleDefaults,
  eventScheduleDetails,
  scheduleValuesForValidation,
} from "@/features/events/lib/scheduledEvent";
import {
  futureScheduleSchema,
  type ScheduleValues,
} from "@/features/events/schemas/scheduleSchema";

export function useEventRescheduleForm(event: ScheduledEvent) {
  const schedule = useForm<ScheduleValues>({
    resolver: (values, context, options) =>
      zodResolver(futureScheduleSchema)(
        scheduleValuesForValidation(values, event.series),
        context,
        options,
      ),
    defaultValues: eventScheduleDefaults(event),
  });
  const row = useWatch({ control: schedule.control, name: "exercises.0" });
  return { schedule, row, ...eventScheduleDetails(row, event.series) };
}
