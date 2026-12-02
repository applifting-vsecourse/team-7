import { useState } from "react";
import { Alert, Button, Tabs } from "@heroui/react";
import { useQuery } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";

import { useSession } from "@/features/auth/hooks/useSession";
import { selectedDogIdsAtom } from "@/features/dogs/atoms/selectedDogIdsAtom";
import {
  useSubscription,
  usePlusOffer,
} from "@/features/subscription/hooks/useSubscription";

import { overviewQueryOptions } from "../api/overviewQueryOptions";
import { CopyWeekPlan } from "./CopyWeekPlan";
import { MonthlyRecap } from "./MonthlyRecap";
import { NeglectedDisciplines } from "./NeglectedDisciplines";
import { OverviewEvents } from "./OverviewEvents";
import { WeekAgenda } from "./WeekAgenda";
import { WeeklyRecap } from "./WeeklyRecap";
import { WeeklyStats } from "./WeeklyStats";
import { WeeklyTrends } from "./WeeklyTrends";
import { WelcomeBack } from "./WelcomeBack";

const layout =
  "grid w-full gap-8 xl:grid-cols-[var(--container-overview-side)_minmax(0,1fr)] xl:items-start";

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
  // After copying last week the plan card stays to show the filled week.
  const [copied, setCopied] = useState(false);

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

  // Overdue trainings; today's and the week's live in the agenda (US-019).
  const unfinished = query.data.events
    .filter((event) => !event.completedAt)
    .map((event) => {
      const date = parseISO(event.startsAt);
      return {
        id: event.id,
        scheduledEvent: event,
        dogName: event.dog.name,
        kind: event.kind,
        discipline: event.exercise?.goal.discipline.name,
        exercise: event.exercise?.name,
        time: format(date, "HH:mm"),
        date: format(date, "yyyy-MM-dd"),
        durationMinutes: event.durationMinutes,
        state: "unfinished" as const,
      };
    })
    .filter((event) => event.date < query.data.today);
  const { stats, weeklyRecap: recap } = query.data;
  const offerCopy = recap !== null && (stats.plannedExercises === 0 || copied);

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
      <OverviewEvents isUpdating={query.isPlaceholderData}>
        {/* US-019: two self-contained tabs. Wide screens: a narrow column of
            summary cards beside the main column; phones: stacked. */}
        <Tabs className="w-full">
          <Tabs.ListContainer>
            <Tabs.List aria-label={t(($) => $.navigation.overview)}>
              <Tabs.Tab id="week">
                {t(($) => $.overview.thisWeek)}
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab id="stats">
                {t(($) => $.overview.statsTab)}
                <Tabs.Indicator />
              </Tabs.Tab>
            </Tabs.List>
          </Tabs.ListContainer>
          <Tabs.Panel id="week" className="pt-6">
            <div className={layout}>
              <div className="flex min-w-0">
                {offerCopy ? (
                  <CopyWeekPlan
                    recap={recap}
                    onCopied={() => setCopied(true)}
                  />
                ) : (
                  <WeeklyStats data={stats} />
                )}
              </div>
              <WeekAgenda
                weekStart={stats.weekStart}
                today={query.data.today}
                overdue={unfinished}
              />
            </div>
          </Tabs.Panel>
          <Tabs.Panel id="stats" className="pt-6">
            {/* Trends get up to six week columns; last week and the
                month widen into the rest instead of leaving it empty. */}
            <div className="grid w-full gap-8 xl:grid-cols-[minmax(var(--container-overview-side),1fr)_minmax(0,var(--container-overview-trends))]">
              <div className="flex min-w-0 flex-col gap-8">
                {/* Wrapped so its h-full keeps the natural height. */}
                {recap && (
                  <div className="flex min-w-0">
                    <WeeklyRecap recap={recap} stats={stats} />
                  </div>
                )}
                <MonthlyRecap />
              </div>
              {/* Stretches to the side column's height (h-full). */}
              <WeeklyTrends data={stats} />
            </div>
          </Tabs.Panel>
        </Tabs>
      </OverviewEvents>
    </>
  );
}
