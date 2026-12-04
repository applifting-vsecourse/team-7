import { Disclosure } from "@heroui/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { cn } from "@/lib/utils";

import {
  adminAnalyticsEventsQueryOptions,
  type AnalyticsEventType,
  type AnalyticsPeriod,
} from "@/features/admin/api/adminAnalyticsQueryOptions";

import { AnalyticsEventsTable } from "./AnalyticsEventsTable";
import { AnalyticsQueryState } from "./AnalyticsQueryState";

// API event types are snake_case; translation keys are camelCase.
const eventTypeKeys = {
  dog_created: "dogCreated",
  plan_created: "planCreated",
  exercise_scheduled: "exerciseScheduled",
  result_saved: "resultSaved",
  trial_started: "trialStarted",
  subscription_paid: "subscriptionPaid",
  subscription_cancelled: "subscriptionCancelled",
  subscription_resumed: "subscriptionResumed",
  user_registered: "userRegistered",
  clicker_used: "clickerUsed",
  video_uploaded: "videoUploaded",
  lesson_scheduled: "lessonScheduled",
  lesson_completed: "lessonCompleted",
  goal_completed: "goalCompleted",
  catalog_discipline_added: "catalogDisciplineAdded",
  onboarding_completed: "onboardingCompleted",
} as const satisfies Record<AnalyticsEventType, string>;

export function AnalyticsEvents({ period }: { period: AnalyticsPeriod }) {
  const { t } = useTranslation();
  const query = useQuery(adminAnalyticsEventsQueryOptions(period));
  const typeLabel = (type: AnalyticsEventType) =>
    t(($) => $.analytics.eventTypes[eventTypeKeys[type]]);
  const data = query.data;

  return (
    <section aria-labelledby="analytics-events" className="flex flex-col gap-4">
      <h2
        id="analytics-events"
        className="text-xl leading-7 font-semibold tracking-tight"
      >
        {t(($) => $.analytics.events)}
      </h2>
      {!data ? (
        <AnalyticsQueryState
          isPending={query.isPending}
          isError={query.isError}
          error={t(($) => $.analytics.errorEvents)}
          onRetry={() => void query.refetch()}
        />
      ) : data.total === 0 ? (
        <p className="animate-enter text-sm text-muted">
          {t(($) => $.analytics.emptyEvents)}
        </p>
      ) : (
        <div
          className={cn(
            "flex flex-col gap-6 state-dim",
            query.isPlaceholderData && "opacity-60",
          )}
          aria-busy={query.isPlaceholderData}
        >
          {/* The log exists to verify tracking (#39 AC), not for reading. */}
          <Disclosure className="w-full">
            <Disclosure.Heading>
              <Disclosure.Trigger className="inline-flex items-center gap-2 text-base font-medium">
                {t(($) => $.analytics.eventsLog, {
                  shown: data.events.length,
                })}
                <Disclosure.Indicator />
              </Disclosure.Trigger>
            </Disclosure.Heading>
            <Disclosure.Content>
              <Disclosure.Body className="pt-2">
                <AnalyticsEventsTable
                  events={data.events}
                  typeLabel={typeLabel}
                />
              </Disclosure.Body>
            </Disclosure.Content>
          </Disclosure>
        </div>
      )}
    </section>
  );
}
