import {
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
  useId,
  useState,
} from "react";
import { ChevronRight } from "@gravity-ui/icons";
import {
  Button,
  buttonVariants,
  ToggleButton,
  ToggleButtonGroup,
} from "@heroui/react";
import { Link } from "@tanstack/react-router";
import { addDays, format, parseISO } from "date-fns";
import { useTranslation } from "react-i18next";

import { ROUTES } from "@/app/routes";
import { withViewTransition } from "@/lib/motion";
import { pluralForm } from "@/lib/plural";
import { capitalizeFirst, cn } from "@/lib/utils";

import { Event } from "@/features/events/components/Event";
import { useCalendarEvents } from "@/features/events/hooks/useCalendarEvents";

import { MoveToTodayButton } from "./MoveToTodayButton";
import { UnfinishedEvents } from "./UnfinishedEvents";

// A day's dot per training: done filled, planned outlined, unfinished warning.
// On the chosen day (accent background) the accent dots turn white.
const dots = {
  completed: "bg-accent group-data-[selected=true]:bg-accent-foreground",
  upcoming:
    "ring-1 ring-accent ring-inset group-data-[selected=true]:ring-accent-foreground",
  unfinished: "bg-warning",
};
const MAX_DOTS = 4;

/**
 * US-019: this week as a strip of days with the chosen day's trainings
 * below, today first. Replaces the separate today / tomorrow lists.
 */
export function WeekAgenda({
  weekStart,
  today,
  overdue,
  summary,
  lastWeek,
}: {
  weekStart: string;
  today: string;
  /** Overdue trainings, listed beside the chosen day from lg up. */
  overdue: ComponentProps<typeof UnfinishedEvents>["events"];
  /** This week's card, the main one on the left on wide screens. */
  summary: ReactNode;
  /** Last week's recap, above the strip on wide screens. */
  lastWeek?: ReactNode;
}) {
  const { t, i18n } = useTranslation();
  const headingId = useId();
  const locale = i18n.resolvedLanguage ?? "cs";
  const start = parseISO(weekStart);
  const days = Array.from({ length: 7 }, (_, index) => addDays(start, index));
  const keys = days.map((day) => format(day, "yyyy-MM-dd"));
  const [chosen, setChosen] = useState(today);
  // Overnight the week moves on; fall back to today, then to Monday.
  const selected = keys.includes(chosen)
    ? chosen
    : keys.includes(today)
      ? today
      : keys[0]!;
  const { query, eventsOf } = useCalendarEvents(start, addDays(start, 7));
  const events = eventsOf(parseISO(selected)).toSorted((a, b) =>
    a.time.localeCompare(b.time),
  );
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short" });
  const longDate = new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "numeric",
  });
  const count = (n: number) =>
    t(($) => $.calendar.exerciseCount[pluralForm(n)], { count: n });
  const relative =
    selected === today
      ? t(($) => $.overview.agenda.today)
      : selected === format(addDays(parseISO(today), 1), "yyyy-MM-dd")
        ? t(($) => $.overview.agenda.tomorrow)
        : null;
  const select = (key: string) =>
    void withViewTransition(
      () => setChosen(key),
      [key < selected ? "back" : "forward"],
    );

  return (
    // Wide: this week is the main card on the left, as tall as last week
    // and the week strip stacked on the right; the chosen day and the
    // overdue trainings follow across the full width. Phones: this week,
    // last week, the strip, the lists.
    <div className="flex w-full min-w-0 flex-col gap-8 xl:grid xl:grid-cols-2">
      <div className="order-first flex min-w-0 xl:order-none xl:col-start-1 xl:row-span-2 xl:row-start-1">
        {summary}
      </div>
      {lastWeek && (
        <div className="flex min-w-0 xl:col-start-2 xl:row-start-1">
          {lastWeek}
        </div>
      )}
      <section aria-labelledby={headingId} className="contents">
        <div
          className={cn(
            "flex min-w-0 flex-col gap-4 xl:col-start-2",
            lastWeek ? "xl:row-start-2" : "xl:row-span-2 xl:row-start-1",
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id={headingId}
              className="text-xl leading-7 font-semibold tracking-tight"
            >
              {t(($) => $.overview.agenda.title)}
            </h2>
            <Link
              to={ROUTES.calendar}
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              {t(($) => $.overview.agenda.openCalendar)}
              <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
          </div>

          <ToggleButtonGroup
            aria-label={t(($) => $.overview.agenda.days)}
            selectionMode="single"
            disallowEmptySelection
            isDetached
            fullWidth
            selectedKeys={[selected]}
            onSelectionChange={(keys) => {
              const [key] = keys;
              if (typeof key === "string" && key !== selected) select(key);
            }}
          >
            {days.map((day, index) => {
              const key = keys[index]!;
              const dayEvents = eventsOf(day);
              return (
                <ToggleButton
                  key={key}
                  id={key}
                  aria-label={t(($) => $.overview.agenda.dayLabel, {
                    date: longDate.format(day),
                    exercises: count(dayEvents.length),
                  })}
                  aria-current={key === today ? "date" : undefined}
                  variant="ghost"
                  className="group h-auto min-w-0 flex-1 flex-col gap-1 border border-border px-0 py-2 data-[selected=true]:border-transparent"
                >
                  {/* Today stands out in the accent; the chosen day is filled. */}
                  <span
                    className={cn(
                      "text-xs leading-4 group-data-[selected=true]:text-accent-foreground",
                      key === today
                        ? "font-semibold text-accent"
                        : "text-muted",
                    )}
                  >
                    {weekday.format(day)}
                  </span>
                  <span
                    className={cn(
                      "text-lg leading-6 font-semibold tabular-nums group-data-[selected=true]:text-accent-foreground",
                      key === today && "text-accent",
                    )}
                  >
                    {format(day, "d")}
                  </span>
                  <span aria-hidden="true" className="flex h-1.5 gap-0.5">
                    {dayEvents.slice(0, MAX_DOTS).map((event) => (
                      <span
                        key={event.id}
                        className={cn(
                          "size-1.5 rounded-full state-colors",
                          dots[event.state ?? "upcoming"],
                        )}
                      />
                    ))}
                  </span>
                </ToggleButton>
              );
            })}
          </ToggleButtonGroup>
          <ul
            aria-hidden="true"
            className="flex flex-wrap gap-x-4 gap-y-1 text-xs leading-5 text-muted"
          >
            {(
              [
                ["completed", t(($) => $.overview.agenda.legendDone)],
                ["upcoming", t(($) => $.overview.agenda.legendPlanned)],
                ["unfinished", t(($) => $.overview.agenda.legendUnfinished)],
              ] as const
            ).map(([state, label]) => (
              <li key={state} className="flex items-center gap-1.5">
                <span className={cn("size-1.5 rounded-full", dots[state])} />
                {label}
              </li>
            ))}
          </ul>
        </div>

        {/* One grid for both lists (from lg): the n-th tile of the chosen day
          and the n-th overdue one share a row, so they always line up. */}
        <div className="grid gap-3 lg:grid-cols-2 lg:gap-x-8 xl:col-span-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2 lg:col-start-1 lg:row-start-1">
            <h3 className="text-base leading-6 font-semibold tracking-tight">
              {capitalizeFirst(longDate.format(parseISO(selected)))}
              {relative && ` · ${relative}`}
            </h3>
            {events.length > 0 && (
              <p className="text-sm leading-6 text-muted">
                {count(events.length)}
              </p>
            )}
          </div>
          {query.isError ? (
            <div className="flex flex-col items-start gap-3 lg:col-start-1 lg:row-start-2">
              <p role="alert" className="text-sm leading-6 text-danger">
                {t(($) => $.overview.agenda.loadError)}
              </p>
              <Button variant="secondary" onPress={() => void query.refetch()}>
                {t(($) => $.dogs.retry)}
              </Button>
            </div>
          ) : query.isPending ? (
            <p
              role="status"
              className="text-sm leading-6 text-muted lg:col-start-1 lg:row-start-2"
            >
              {t(($) => $.overview.loading)}
            </p>
          ) : events.length === 0 ? (
            <p
              key={selected}
              className="animate-enter text-sm leading-6 text-muted lg:col-start-1 lg:row-start-2"
            >
              {t(($) => $.overview.agenda.empty)}
            </p>
          ) : (
            <ul key={selected} className="contents">
              {events.map(({ id, ...event }, index) => (
                <li
                  key={id}
                  className="flex min-w-0 animate-enter stagger-delay lg:col-start-1 lg:row-start-(--row)"
                  style={{ "--row": index + 2, "--i": index } as CSSProperties}
                >
                  <Event
                    {...event}
                    headingLevel="h4"
                    action={
                      event.state === "unfinished" && (
                        <MoveToTodayButton
                          event={{ id, ...event }}
                          today={today}
                        />
                      )
                    }
                  />
                </li>
              ))}
            </ul>
          )}
          <UnfinishedEvents
            events={overdue}
            today={today}
            before={selected < today ? selected : undefined}
          />
        </div>
      </section>
    </div>
  );
}
