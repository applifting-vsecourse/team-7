import { Alert } from "@heroui/react";
import { parseISO } from "date-fns";
import { useTranslation } from "react-i18next";

import { displayRate } from "@/features/dogs/lib/displayRate";
import type { ScheduledEvent } from "@/features/events/api/eventsQueryOptions";

import { ExerciseTrendChart } from "./ExerciseTrendChart";

type Props = {
  completed: ScheduledEvent[];
  measured: ScheduledEvent[];
  successHint?: string;
};

export function ExerciseTrends({ completed, measured, successHint }: Props) {
  const { t, i18n } = useTranslation();
  // Chart points span years, so their tooltips include the year.
  const chartDateFormatter = new Intl.DateTimeFormat(
    i18n.resolvedLanguage ?? "cs",
    { day: "numeric", month: "numeric", year: "numeric" },
  );
  const percent = new Intl.NumberFormat(i18n.resolvedLanguage ?? "cs", {
    style: "percent",
  });
  return (
    <>
      <section
        className="flex w-full max-w-200 flex-col gap-4"
        aria-labelledby="exercise-rating-heading"
      >
        <h2
          id="exercise-rating-heading"
          className="text-2xl font-semibold tracking-tight"
        >
          {t(($) => $.exerciseDetail.chart)}
        </h2>
        {completed.length < 2 ? (
          <Alert status="accent">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>
                {t(($) => $.exerciseDetail.chartWaiting)}
              </Alert.Title>
            </Alert.Content>
          </Alert>
        ) : (
          <ExerciseTrendChart
            tone="accent"
            label={t(($) => $.exerciseDetail.chart)}
            valueHeader={t(($) => $.training.rating)}
            ticks={[1, 2, 3, 4, 5].map((rating) => (
              <tspan key={rating} className="text-warning">
                {"★".repeat(rating)}
                <tspan className="text-muted">{"☆".repeat(5 - rating)}</tspan>
              </tspan>
            ))}
            points={completed.map((event) => ({
              id: event.id,
              date: event.completedAt!,
              value: (event.rating! - 1) / 4,
              text: event.rating,
              title: t(($) => $.exerciseDetail.chartPoint, {
                date: chartDateFormatter.format(parseISO(event.completedAt!)),
                rating: event.rating,
              }),
            }))}
          />
        )}
      </section>
      {/* Figma U1 792:29313 / U2: success chart, points only for measured sessions. */}
      <section
        className="flex w-full max-w-200 flex-col gap-4"
        aria-labelledby="exercise-success-heading"
      >
        <h2
          id="exercise-success-heading"
          className="text-2xl font-semibold tracking-tight"
        >
          {t(($) => $.exerciseDetail.successChart)}
        </h2>
        {measured.length < 2 ? (
          <Alert status="accent">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>
                {t(($) => $.exerciseDetail.successChartWaiting)}
              </Alert.Title>
              {successHint && (
                <Alert.Description>{successHint}</Alert.Description>
              )}
            </Alert.Content>
          </Alert>
        ) : (
          <ExerciseTrendChart
            tone="success"
            label={t(($) => $.exerciseDetail.successChart)}
            valueHeader={t(($) => $.weeklyStats.successRate)}
            ticks={[0, 0.25, 0.5, 0.75, 1].map((rate) => percent.format(rate))}
            points={measured.map((event) => {
              const rate = event.successfulAttempts! / event.totalAttempts!;
              return {
                id: event.id,
                date: event.completedAt!,
                value: rate,
                text: percent.format(displayRate(rate)),
                title: t(($) => $.exerciseDetail.successChartPoint, {
                  date: chartDateFormatter.format(parseISO(event.completedAt!)),
                  rate: percent.format(displayRate(rate)),
                }),
              };
            })}
          />
        )}
      </section>
    </>
  );
}
