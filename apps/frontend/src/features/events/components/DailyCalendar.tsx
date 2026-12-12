import { type ReactNode, useId } from "react";
import { addDays, startOfDay, format, isSameDay } from "date-fns";
import { useTranslation } from "react-i18next";

import { PresenceItem } from "@/components/PresenceItem";
import { PresenceList } from "@/components/PresenceList";
import { QueryFeedback } from "@/components/QueryFeedback";
import { pluralForm } from "@/lib/plural";
import { capitalizeFirst } from "@/lib/utils";

import { useCalendarEvents } from "@/features/events/hooks/useCalendarEvents";

import { CalendarHeading } from "./CalendarHeading";
import { CalendarNavigation } from "./CalendarNavigation";
import { Event } from "./Event";
import { SwipePager } from "./SwipePager";

type DailyCalendarProps = {
  date: Date;
  today: Date;
  onDateChange: (date: Date) => void;
  /** The day / week / month switcher shown in the heading. */
  viewSwitcher: ReactNode;
};

export function DailyCalendar({
  date,
  today,
  onDateChange,
  viewSwitcher,
}: DailyCalendarProps) {
  const { t, i18n } = useTranslation();
  const headingId = useId();
  const day = startOfDay(date);
  const { query, eventsOf } = useCalendarEvents(day, addDays(day, 1), [
    [addDays(day, -1), day],
    [addDays(day, 1), addDays(day, 2)],
  ]);
  const locale = i18n.resolvedLanguage ?? "cs";
  const events = eventsOf(date);
  const dateLabel = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "numeric",
  }).format(date);
  const weekday = capitalizeFirst(
    new Intl.DateTimeFormat(locale, { weekday: "long" }).format(date),
  );

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <CalendarHeading
        title={
          <div
            aria-live="polite"
            aria-atomic="true"
            className="flex flex-wrap items-baseline gap-x-3 gap-y-1"
          >
            <h2
              id={headingId}
              className="text-xl leading-7 font-semibold tracking-tight"
            >
              <time dateTime={format(date, "yyyy-MM-dd")}>{dateLabel}</time>
            </h2>
            <p className="text-base leading-7 font-medium text-muted">
              {weekday} ·{" "}
              {t(($) => $.calendar.exerciseCount[pluralForm(events.length)], {
                count: events.length,
              })}
            </p>
          </div>
        }
        viewSwitcher={viewSwitcher}
        navigation={
          <CalendarNavigation
            label={t(($) => $.calendar.dailyOverview)}
            previousLabel={t(($) => $.calendar.previousDay)}
            nextLabel={t(($) => $.calendar.nextDay)}
            currentLabel={t(($) => $.calendar.today)}
            isCurrent={isSameDay(date, today)}
            onPrevious={() => onDateChange(addDays(date, -1))}
            onNext={() => onDateChange(addDays(date, 1))}
            onCurrent={() => onDateChange(today)}
          />
        }
      />
      {/* Below the heading, so the controls stay put while a view loads. */}
      <QueryFeedback query={query} />
      {/* min-h keeps an empty day swipeable on touch screens. */}
      <SwipePager
        onPrevious={() => onDateChange(addDays(date, -1))}
        onNext={() => onDateChange(addDays(date, 1))}
        className="min-h-40 period-transition md:min-h-0"
      >
        <PresenceList
          empty={
            <p className="animate-enter text-sm text-muted">
              {t(($) => $.calendar.empty)}
            </p>
          }
          as="ol"
          key={format(date, "yyyy-MM-dd")}
          aria-labelledby={headingId}
          className="flex stagger flex-col gap-3"
        >
          {events.map((event) => (
            <PresenceItem key={event.id} className="flex items-start gap-3">
              {/* The tile repeats the time; the column only aids scanning on wider screens. */}
              <span
                aria-hidden="true"
                className="hidden w-18 shrink-0 pt-2 text-sm leading-6 font-medium text-muted sm:block"
              >
                {event.time}
              </span>
              <Event {...event} className="flex-1" />
            </PresenceItem>
          ))}
        </PresenceList>
      </SwipePager>
    </div>
  );
}
