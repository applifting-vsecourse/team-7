import { Alert, Button } from "@heroui/react";
import { useQuery } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";

import { useSession } from "@/features/auth/hooks/useSession";
import { selectedDogIdsAtom } from "@/features/dogs/atoms/selectedDogIdsAtom";
import {
  Calendar,
  type CalendarProps,
} from "@/features/events/components/Calendar";
import {
  useSubscription,
  usePlusOffer,
} from "@/features/subscription/hooks/useSubscription";

import { overviewQueryOptions } from "../api/overviewQueryOptions";
import { MonthlyRecap } from "./MonthlyRecap";
import { NeglectedDisciplines } from "./NeglectedDisciplines";
import { OverviewEvents } from "./OverviewEvents";
import { OverviewSummary } from "./OverviewSummary";
import { WelcomeBack } from "./WelcomeBack";

export function OverviewContent() {
  const { t } = useTranslation();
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
      {query.data.welcomeBack && (
        <WelcomeBack welcome={query.data.welcomeBack} />
      )}
      <NeglectedDisciplines
        items={query.data.neglected}
        weekStart={query.data.stats.weekStart}
      />
      {/* US-017: summaries first (side by side, or tabs on a phone), the
          month as one small card, then the day lists. */}
      <OverviewEvents isUpdating={query.isPlaceholderData}>
        <OverviewSummary
          stats={query.data.stats}
          recap={query.data.weeklyRecap}
        />
        {query.data.monthlyRecap && (
          <MonthlyRecap recap={query.data.monthlyRecap} />
        )}
        <div className="flex flex-col items-start gap-8 self-stretch md:flex-row md:flex-wrap md:content-start">
          {calendars.map((calendar) => (
            <Calendar key={calendar.variant} {...calendar} />
          ))}
        </div>
      </OverviewEvents>
    </>
  );
}
