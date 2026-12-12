import { type ReactNode, useId } from "react";
import { Calendar } from "@heroui/react";
import {
  type CalendarDate,
  getLocalTimeZone,
  parseDate,
} from "@internationalized/date";
import { Link } from "@tanstack/react-router";
import {
  addMonths,
  addDays,
  eachDayOfInterval,
  endOfMonth,
  format,
  isBefore,
  startOfDay,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { useTranslation } from "react-i18next";

import { ROUTES } from "@/app/routes";
import { PresenceItem } from "@/components/PresenceItem";
import { PresenceList } from "@/components/PresenceList";
import { QueryFeedback } from "@/components/QueryFeedback";
import { pluralForm } from "@/lib/plural";
import { capitalizeFirst, cn } from "@/lib/utils";

import { useCalendarEvents } from "@/features/events/hooks/useCalendarEvents";

import { CalendarHeading } from "./CalendarHeading";
import { CalendarNavigation } from "./CalendarNavigation";
import { Event } from "./Event";
import { SwipePager } from "./SwipePager";

type MonthlyCalendarProps = {
  /** The selected day; its month is the one shown. */
  date: Date;
  today: Date;
  onDateChange: (date: Date) => void;
  /** The day / week / month switcher shown in the heading. */
  viewSwitcher: ReactNode;
};

const toIsoDate = (date: Date) => format(date, "yyyy-MM-dd");
const toCalendarDate = (date: Date) => parseDate(toIsoDate(date));
// Whole weeks covering the month: Monday before the 1st to the Monday after
// the last day (exclusive).
const gridRange = (month: Date): [Date, Date] => [
  startOfWeek(month, { weekStartsOn: 1 }),
  addDays(startOfWeek(endOfMonth(month), { weekStartsOn: 1 }), 7),
];
const fromCalendarDate = (date: CalendarDate) =>
  date.toDate(getLocalTimeZone());

export function MonthlyCalendar({
  date,
  today,
  onDateChange,
  viewSwitcher,
}: MonthlyCalendarProps) {
  const { t, i18n } = useTranslation();
  const headingId = useId();
  const locale = i18n.resolvedLanguage ?? "cs";
  const monthStart = startOfMonth(date);
  const [gridStart, gridEnd] = gridRange(monthStart);
  const days = eachDayOfInterval({
    start: gridStart,
    end: addDays(gridEnd, -1),
  });
  const { query, eventsOf } = useCalendarEvents(gridStart, gridEnd, [
    gridRange(addMonths(monthStart, -1)),
    gridRange(addMonths(monthStart, 1)),
  ]);
  const selectedEvents = eventsOf(date);
  const exerciseCount = (count: number) =>
    t(($) => $.calendar.exerciseCount[pluralForm(count)], { count });
  const monthLabel = capitalizeFirst(
    new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(
      monthStart,
    ),
  );
  const weekdayFormatter = new Intl.DateTimeFormat(locale, {
    weekday: "short",
  });
  const fullDateFormatter = new Intl.DateTimeFormat(locale, {
    dateStyle: "full",
  });
  const shortDateFormatter = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "numeric",
  });

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <CalendarHeading
        title={
          <h2
            id={headingId}
            aria-live="polite"
            className="text-xl leading-7 font-semibold tracking-tight"
          >
            {monthLabel}
          </h2>
        }
        viewSwitcher={viewSwitcher}
        navigation={
          <CalendarNavigation
            label={t(($) => $.calendar.monthlyOverview)}
            previousLabel={t(($) => $.calendar.previousMonth)}
            nextLabel={t(($) => $.calendar.nextMonth)}
            currentLabel={t(($) => $.calendar.thisMonth)}
            isCurrent={isSameMonth(date, today)}
            onPrevious={() => onDateChange(addMonths(date, -1))}
            onNext={() => onDateChange(addMonths(date, 1))}
            onCurrent={() => onDateChange(today)}
          />
        }
      />
      {/* Below the heading, so the controls stay put while a view loads. */}
      <QueryFeedback query={query} />

      {/* Wide screens: every day is a tile summarising its exercises and
          opening the day view. */}
      <div className="hidden flex-col gap-3 lg:flex">
        <div
          aria-hidden="true"
          className="grid grid-cols-7 gap-3 px-3 text-sm font-medium text-muted"
        >
          {days.slice(0, 7).map((day) => (
            <span key={day.getDay()}>
              {capitalizeFirst(weekdayFormatter.format(day))}
            </span>
          ))}
        </div>
        <ol
          aria-labelledby={headingId}
          className="grid grid-cols-7 gap-3 period-transition"
        >
          {days.map((day) => {
            const dayEvents = eventsOf(day);
            const isToday = isSameDay(day, today);
            const disciplines = [
              ...new Set(
                dayEvents.map(
                  (event) => event.discipline ?? t(($) => $.lesson.title),
                ),
              ),
            ];
            return (
              <li key={toIsoDate(day)} className="flex">
                <Link
                  to={ROUTES.calendar}
                  search={{ view: "day", date: toIsoDate(day) }}
                  aria-label={t(($) => $.calendar.dayLabel, {
                    date: fullDateFormatter.format(day),
                    exercises: exerciseCount(dayEvents.length),
                  })}
                  aria-current={isToday ? "date" : undefined}
                  className={cn(
                    "flex min-h-24 w-full min-w-0 flex-col gap-2 rounded-2xl p-3 state-colors",
                    isToday
                      ? "bg-accent-soft text-accent-soft-foreground"
                      : isBefore(day, startOfDay(today)) ||
                          !isSameMonth(day, monthStart)
                        ? "text-muted"
                        : "bg-surface-secondary text-foreground hover:bg-surface-tertiary",
                    !isToday && !isSameMonth(day, monthStart) && "opacity-60",
                  )}
                >
                  <span className="text-sm leading-6 font-medium">
                    {day.getDate()}
                  </span>
                  {dayEvents.length > 0 ? (
                    <>
                      <span className="text-xs">
                        {exerciseCount(dayEvents.length)}
                      </span>
                      <span className="text-xs">{disciplines.join(" · ")}</span>
                    </>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Narrow screens: a compact month picker marks days with exercises and
          lists the selected day below it. */}
      {/* Hidden on wide screens, so its period name never clashes with the grid's. */}
      <SwipePager
        onPrevious={() => onDateChange(addMonths(date, -1))}
        onNext={() => onDateChange(addMonths(date, 1))}
        className="flex flex-col gap-6 period-transition lg:hidden"
      >
        <Calendar
          aria-labelledby={headingId}
          firstDayOfWeek="mon"
          value={toCalendarDate(date)}
          focusedValue={toCalendarDate(date)}
          onChange={(value) => onDateChange(fromCalendarDate(value))}
          onFocusChange={(value) => onDateChange(fromCalendarDate(value))}
          className="w-full"
        >
          <Calendar.Grid className="w-full">
            <Calendar.GridHeader>
              {(day) => <Calendar.HeaderCell>{day}</Calendar.HeaderCell>}
            </Calendar.GridHeader>
            <Calendar.GridBody>
              {(day) => (
                <Calendar.Cell date={day}>
                  {({ formattedDate }) => (
                    <>
                      {formattedDate}
                      {eventsOf(fromCalendarDate(day)).length > 0 ? (
                        <Calendar.CellIndicator
                          className={
                            isBefore(fromCalendarDate(day), startOfDay(today))
                              ? "bg-muted"
                              : "bg-accent"
                          }
                        />
                      ) : null}
                    </>
                  )}
                </Calendar.Cell>
              )}
            </Calendar.GridBody>
          </Calendar.Grid>
        </Calendar>
        <section
          aria-labelledby={`${headingId}-day`}
          className="flex flex-col gap-3"
        >
          <h3
            id={`${headingId}-day`}
            className="text-lg leading-7 font-semibold tracking-tight"
          >
            {shortDateFormatter.format(date)} ·{" "}
            {exerciseCount(selectedEvents.length)}
          </h3>
          <PresenceList
            empty={
              <p className="animate-enter text-sm text-muted">
                {t(($) => $.calendar.empty)}
              </p>
            }
            key={toIsoDate(date)}
            className="flex stagger flex-col gap-3"
          >
            {selectedEvents.map((event) => (
              <PresenceItem key={event.id}>
                <Event {...event} headingLevel="h4" />
              </PresenceItem>
            ))}
          </PresenceList>
        </section>
      </SwipePager>
    </div>
  );
}
