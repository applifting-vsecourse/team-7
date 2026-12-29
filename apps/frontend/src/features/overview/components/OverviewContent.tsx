import type { ComponentType } from "react";
import { Alert, Button } from "@heroui/react";
import { useQuery } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";

import type { CalendarProps } from "@/components/events/CalendarProps";
import { selectedDogIdsAtom } from "@/entities/dog/atoms/selectedDogIdsAtom";
import {
  useSubscription,
  usePlusOffer,
} from "@/entities/subscription/hooks/useSubscription";

import { useSession } from "@/features/auth/hooks/useSession";
import { overviewQueryOptions } from "@/features/overview/api/overviewQueryOptions";

import {
  NeglectedDisciplines,
  type ScheduleDialog,
} from "./NeglectedDisciplines";
import { OverviewEvents } from "./OverviewEvents";
import { WeeklyStats } from "./WeeklyStats";

export function OverviewContent({
  Calendar,
  ScheduleExerciseDialog,
}: {
  Calendar: ComponentType<CalendarProps>;
  ScheduleExerciseDialog: ScheduleDialog;
}) {
  const { t, i18n } = useTranslation();
  const { user } = useSession();
  const subscription = useSubscription();
  const offer = usePlusOffer();
  const remainingTrial =
    subscription.data?.status === "trial" && subscription.data.trialEndsAt
      ? Date.parse(subscription.data.trialEndsAt) - subscription.dataUpdatedAt
      : Infinity;
  const selected = useAtomValue(selectedDogIdsAtom);
  const query = useQuery(overviewQueryOptions(user?.id, selected));

  if (query.isPending) {
    return (
      <p role="status" className="text-sm text-muted">
        {t(($) => $.overview.loading)}
      </p>
    );
  }
  if (query.isError) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p role="alert" className="text-sm text-danger">
          {t(($) => $.overview.loadError)}
        </p>
        <Button variant="secondary" onPress={() => void query.refetch()}>
          {t(($) => $.dogs.retry)}
        </Button>
      </div>
    );
  }

  const variants = ["today", "tomorrow", "unfinished"] as const;
  const calendars: CalendarProps[] = variants.map((variant) => ({
    variant,
    events: [],
  }));
  for (const event of query.data.events) {
    const date = parseISO(event.completedAt ?? event.startsAt);
    const day = format(date, "yyyy-MM-dd");
    const variant =
      day === query.data.today
        ? "today"
        : day === query.data.tomorrow
          ? "tomorrow"
          : "unfinished";
    if (variant === "unfinished" && event.completedAt) continue;
    calendars
      .find((calendar) => calendar.variant === variant)!
      .events.push({
        id: event.id,
        scheduledEvent: event,
        dogName: event.dog.name,
        kind: event.kind,
        discipline: event.exercise?.goal.discipline.name,
        exercise: event.exercise?.name,
        time: format(date, "HH:mm"),
        date: variant === "unfinished" ? day : undefined,
        durationMinutes: event.durationMinutes,
        state: event.completedAt
          ? "completed"
          : variant === "unfinished"
            ? "unfinished"
            : "upcoming",
      });
  }
  for (const calendar of calendars) {
    calendar.events.sort((a, b) =>
      `${a.date ?? ""}${a.time}`.localeCompare(`${b.date ?? ""}${b.time}`),
    );
  }
  return (
    <>
      {subscription.data?.status === "pastDue" &&
        subscription.data.graceEndsAt && (
          <Alert status="danger" className="flex-wrap">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>
                {t(($) => $.subscription.paymentFailed)}
              </Alert.Title>
              <Alert.Description>
                {t(($) => $.subscription.paymentDue, {
                  date: new Intl.DateTimeFormat(i18n.language, {
                    timeZone: "Europe/Prague",
                  }).format(new Date(subscription.data.graceEndsAt)),
                })}
              </Alert.Description>
            </Alert.Content>
            <Button
              size="sm"
              className="w-full sm:w-auto"
              onPress={() => offer({ reason: "renew" })}
            >
              {t(($) => $.payments.pay)}
            </Button>
          </Alert>
        )}
      {remainingTrial > 0 && remainingTrial <= 86400_000 && (
        <Alert status="warning" className="flex-wrap">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{t(($) => $.limits.trialEnding)}</Alert.Title>
            <Alert.Description>
              {t(($) => $.limits.trialEndingDescription)}
            </Alert.Description>
          </Alert.Content>
          <Button
            variant="secondary"
            className="w-full sm:w-auto"
            onPress={() => offer({ reason: "renew" })}
          >
            {t(($) => $.subscription.pay)}
          </Button>
        </Alert>
      )}
      <NeglectedDisciplines
        ScheduleExerciseDialog={ScheduleExerciseDialog}
        items={query.data.neglected}
        weekStart={query.data.stats.weekStart}
      />
      <OverviewEvents isUpdating={query.isPlaceholderData}>
        <WeeklyStats data={query.data.stats} />
        {calendars.map((calendar) => (
          <Calendar key={calendar.variant} {...calendar} />
        ))}
      </OverviewEvents>
    </>
  );
}
