import { type CSSProperties, useId, useState } from "react";
import type { WeeklyRecapData } from "../api/overviewQueryOptions";
import { CircleCheck, Copy } from "@gravity-ui/icons";
import { Button, buttonVariants } from "@heroui/react";
import { Link } from "@tanstack/react-router";
import { addDays, parseISO } from "date-fns";
import { useTranslation } from "react-i18next";

import { ROUTES } from "@/app/routes";
import { Burst } from "@/components/Burst";
import { pluralForm } from "@/lib/plural";
import { cn } from "@/lib/utils";

import { useCopyWeek } from "../hooks/useCopyWeek";

/**
 * US-011 / US-019: this week has no plan yet, so last week's is offered in one
 * tap. The days fill in once copied and the card stays to celebrate it.
 */
export function CopyWeekPlan({
  recap,
  onCopied,
}: {
  recap: WeeklyRecapData;
  onCopied: () => void;
}) {
  const { t, i18n } = useTranslation();
  const headingId = useId();
  const locale = i18n.resolvedLanguage ?? "cs";
  const [copies, setCopies] = useState(0);
  const copy = useCopyWeek(() => {
    setCopies(copies + 1);
    onCopied();
  });
  const planned = recap.nextWeek.planned;
  const total = planned.reduce((sum, count) => sum + count, 0);
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short" });
  const start = parseISO(recap.nextWeek.weekStart);
  const dayCount = new Intl.NumberFormat(locale, {
    style: "unit",
    unit: "day",
    unitDisplay: "long",
  }).format(planned.filter(Boolean).length);

  return (
    <section
      aria-labelledby={headingId}
      className="flex h-full w-full min-w-0 flex-col gap-4"
    >
      <h2
        id={headingId}
        className="text-xl leading-7 font-semibold tracking-tight"
      >
        {t(($) => $.weeklyRecap.planThisWeek)}
      </h2>
      <div
        className={cn(
          "relative flex flex-1 flex-col gap-4 rounded-2xl bg-background p-4 shadow-card",
          total === 0 && "glow",
        )}
      >
        <ol className="grid grid-cols-7 gap-1">
          {planned.map((count, index) => {
            const day = weekday.format(addDays(start, index));
            return (
              <li
                key={index}
                className="flex min-w-0 flex-col items-center gap-1 text-xs text-muted"
              >
                <span aria-hidden="true">{day}</span>
                <span
                  aria-label={t(($) => $.weeklyRecap.dayPlan, { day, count })}
                  className={cn(
                    "flex size-9 items-center justify-center rounded-full text-sm font-semibold state-colors",
                    count
                      ? "animate-pop bg-accent text-accent-foreground stagger-delay"
                      : "bg-default text-muted",
                  )}
                  style={{ "--i": index } as CSSProperties}
                >
                  {count || "–"}
                </span>
              </li>
            );
          })}
        </ol>
        {copies > 0 && <Burst key={copies} />}
        {total > 0 ? (
          <p className="flex animate-enter items-center gap-2 text-sm leading-6 font-medium">
            <CircleCheck
              className="size-4 shrink-0 text-accent"
              aria-hidden="true"
            />
            {t(($) => $.weeklyRecap.ready[pluralForm(total)], {
              count: total,
              days: dayCount,
            })}
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-sm leading-6 text-muted">
              {t(($) => $.weeklyRecap.empty)}
            </p>
            <div className="flex flex-wrap gap-3">
              <Button
                className="flex-auto"
                isPending={copy.isPending}
                onPress={() => copy.mutate(recap.weekStart)}
              >
                <Copy className="size-4" aria-hidden="true" />
                {t(($) => $.weeklyRecap.copy)}
              </Button>
              <Link
                to={ROUTES.calendar}
                className={buttonVariants({
                  variant: "tertiary",
                  className: "flex-auto",
                })}
              >
                {t(($) => $.weeklyRecap.planManually)}
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
