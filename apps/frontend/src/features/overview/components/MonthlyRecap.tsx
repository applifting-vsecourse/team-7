import { useEffect, useId, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
} from "@gravity-ui/icons";
import { Button, Chip } from "@heroui/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { addDays, addMonths, format, parseISO, startOfWeek } from "date-fns";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";

import { withViewTransition } from "@/lib/motion";
import { pluralForm } from "@/lib/plural";
import { capitalizeFirst, cn } from "@/lib/utils";

import { useSession } from "@/features/auth/hooks/useSession";
import { selectedDogIdsAtom } from "@/features/dogs/atoms/selectedDogIdsAtom";
import { displayRate } from "@/features/dogs/lib/displayRate";

import { monthlyRecapQueryOptions } from "../api/overviewQueryOptions";

// Trainings per day → shade; neutral accent, green is for gains only.
const shade = (count: number) =>
  count >= 3
    ? "bg-accent font-semibold text-accent-foreground"
    : count === 2
      ? "bg-accent/60 text-foreground"
      : count === 1
        ? "bg-accent-soft text-foreground"
        : "bg-default text-muted";

/**
 * US-017: a month of the selected dogs' trainings, the current month first,
 * paged with the arrows. A calendar with a row per week (Monday to Sunday),
 * each day shaded by its trainings, and one line of highlights.
 */
export function MonthlyRecap() {
  const { t, i18n } = useTranslation();
  const { user } = useSession();
  const queryClient = useQueryClient();
  const headingId = useId();
  const locale = i18n.resolvedLanguage ?? "cs";
  const dogIds = useAtomValue(selectedDogIdsAtom);
  const [today] = useState(() => new Date());
  const current = format(today, "yyyy-MM");
  const [month, setMonth] = useState(current);
  const query = useQuery(monthlyRecapQueryOptions(user?.id, dogIds, month));
  const start = parseISO(`${month}-01`);
  const previous = format(addMonths(start, -1), "yyyy-MM");

  // Paging back is the usual move, so the month before is ready when asked.
  useEffect(() => {
    void queryClient.prefetchQuery(
      monthlyRecapQueryOptions(user?.id, dogIds, previous),
    );
  }, [queryClient, user?.id, dogIds, previous]);

  const page = (offset: number) =>
    void withViewTransition(
      () => setMonth(format(addMonths(start, offset), "yyyy-MM")),
      [offset < 0 ? "back" : "forward"],
    );

  const monthName = capitalizeFirst(
    new Intl.DateTimeFormat(locale, { month: "long" }).format(start),
  );
  const title =
    start.getFullYear() === today.getFullYear()
      ? monthName
      : `${monthName} ${start.getFullYear()}`;
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short" });
  // The column headings run Monday to Sunday.
  const monday = startOfWeek(today, { weekStartsOn: 1 });
  const date = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "numeric",
  });
  const percent = new Intl.NumberFormat(locale, { style: "percent" });
  // The kept previous month never fills the new one's calendar: while a
  // month loads, its days stay empty.
  const data = query.data?.month.startsWith(month) ? query.data : null;
  const days = Array.from(
    {
      length: new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate(),
    },
    (_, index) => data?.perDay[index] ?? 0,
  );
  const offset = (start.getDay() + 6) % 7;
  const isCurrent = month === current;
  const todayIndex = isCurrent ? today.getDate() - 1 : -1;
  const activeDays = new Intl.NumberFormat(locale, {
    style: "unit",
    unit: "day",
    unitDisplay: "long",
  }).format(data?.activeDays ?? 0);
  // A month still running isn't compared with a whole one.
  const change =
    data && !isCurrent ? data.completed - data.previousCompleted : null;
  const highlights = data
    ? [
        data.bestDay &&
          t(($) => $.monthlyRecap.bestDayValue, {
            date: date.format(parseISO(data.bestDay)),
          }),
        data.topExercise &&
          t(($) => $.monthlyRecap.topExerciseValue, {
            name: data.topExercise.name,
          }),
        data.successRate !== null &&
          t(($) => $.monthlyRecap.successRateValue, {
            rate: percent.format(displayRate(data.successRate)),
          }),
      ].filter(Boolean)
    : [];

  return (
    <article
      aria-labelledby={headingId}
      className="flex w-full min-w-0 flex-col gap-4 rounded-2xl bg-background p-4 shadow-card"
    >
      <div className="flex items-center justify-between gap-3">
        <h2
          id={headingId}
          className="min-w-0 truncate text-base leading-6 font-semibold tracking-tight"
        >
          {title}
        </h2>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            isIconOnly
            size="sm"
            variant="ghost"
            aria-label={t(($) => $.monthlyRecap.previous)}
            onPress={() => page(-1)}
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </Button>
          <Button
            isIconOnly
            size="sm"
            variant="ghost"
            aria-label={t(($) => $.monthlyRecap.next)}
            isDisabled={isCurrent}
            onPress={() => page(1)}
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {query.isError && !data ? (
        <div className="flex flex-col items-start gap-3">
          <p
            role="alert"
            className="animate-enter text-sm leading-6 text-danger"
          >
            {t(($) => $.monthlyRecap.error)}
          </p>
          <Button
            size="sm"
            variant="secondary"
            onPress={() => void query.refetch()}
          >
            {t(($) => $.dogs.retry)}
          </Button>
        </div>
      ) : (
        <>
          <div className="flex min-h-6 flex-wrap items-center gap-x-3 gap-y-1">
            {data ? (
              <p className="text-sm leading-6 text-muted">
                <span className="font-semibold text-foreground tabular-nums">
                  {data.completed}
                </span>{" "}
                {t(
                  ($) => $.monthlyRecap.trainings[pluralForm(data.completed)],
                  { days: activeDays },
                )}
              </p>
            ) : (
              <p role="status" className="text-sm leading-6 text-muted">
                {t(($) => $.monthlyRecap.loading)}
              </p>
            )}
            {change !== null && (
              <Chip
                size="sm"
                color={change > 0 ? "success" : "default"}
                className={cn(change > 0 && "shine")}
              >
                {change > 0 && (
                  <ArrowUp className="size-3" aria-hidden="true" />
                )}
                {change < 0 && (
                  <ArrowDown className="size-3" aria-hidden="true" />
                )}
                <Chip.Label>
                  {change > 0
                    ? t(($) => $.monthlyRecap.more, { count: change })
                    : change < 0
                      ? t(($) => $.monthlyRecap.less, { count: -change })
                      : t(($) => $.monthlyRecap.same)}
                </Chip.Label>
              </Chip>
            )}
          </div>

          <div
            className={cn(
              "flex flex-col gap-1 state-dim period-transition",
              query.isPlaceholderData && "opacity-60",
            )}
          >
            <div
              aria-hidden="true"
              className="grid grid-cols-7 gap-1 text-center text-xs leading-5 text-muted"
            >
              {Array.from({ length: 7 }, (_, index) => (
                <span key={index}>
                  {weekday.format(addDays(monday, index))}
                </span>
              ))}
            </div>
            <div
              role="img"
              aria-label={t(($) => $.monthlyRecap.calendar, {
                month: title,
                count: data?.completed ?? 0,
                days: activeDays,
              })}
              className="grid grid-cols-7 gap-1"
            >
              {Array.from({ length: offset }, (_, index) => (
                <span key={`before-${index}`} />
              ))}
              {days.map((count, index) => {
                const future = isCurrent && index > todayIndex;
                return (
                  <span
                    key={index}
                    title={
                      future
                        ? undefined
                        : t(($) => $.monthlyRecap.dayTitle, {
                            date: date.format(addDays(start, index)),
                            count,
                          })
                    }
                    aria-current={index === todayIndex ? "date" : undefined}
                    className={cn(
                      "flex h-9 min-w-0 items-center justify-center rounded-md text-xs tabular-nums state-colors",
                      future ? "bg-default/40 text-muted" : shade(count),
                      // Today: a ring in the text colour, visible on every shade.
                      index === todayIndex &&
                        "ring-2 ring-foreground ring-inset",
                    )}
                  >
                    {index + 1}
                  </span>
                );
              })}
            </div>
            {/* The calendar is one image; its days with trainings are read out here. */}
            <ul className="sr-only">
              {days.map((count, index) =>
                count ? (
                  <li key={index}>
                    {t(($) => $.monthlyRecap.dayTitle, {
                      date: date.format(addDays(start, index)),
                      count,
                    })}
                  </li>
                ) : null,
              )}
            </ul>
            <div
              aria-hidden="true"
              className="flex items-center justify-end gap-1 pt-1 text-xs leading-5 text-muted"
            >
              {t(($) => $.monthlyRecap.legendLess)}
              {[0, 1, 2, 3].map((count) => (
                <span
                  key={count}
                  className={cn("size-3 rounded-md", shade(count))}
                />
              ))}
              {t(($) => $.monthlyRecap.legendMore)}
            </div>
          </div>

          {data && (
            <p className="animate-enter text-sm leading-6 text-muted">
              {data.completed === 0
                ? t(($) => $.monthlyRecap.empty)
                : highlights.join(" · ")}
            </p>
          )}
        </>
      )}
    </article>
  );
}
