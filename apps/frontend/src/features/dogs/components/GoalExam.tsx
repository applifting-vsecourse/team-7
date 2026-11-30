import { useState } from "react";
import type { DogGoalAssignment } from "../api/dogProfileQueryOptions";
import { Flag } from "@gravity-ui/icons";
import { Chip, Label, Meter } from "@heroui/react";
import { differenceInCalendarDays, parseISO, startOfDay } from "date-fns";
import { useTranslation } from "react-i18next";

import { Burst } from "@/components/Burst";
import { useCountUp } from "@/hooks/useCountUp";
import { cn } from "@/lib/utils";

/**
 * US-015: countdown to a planned exam or competition and the goal's readiness
 * (mastered exercises). Shown only with a date that hasn't passed.
 */
export function GoalExam({
  assignment,
  dogName,
  exerciseNames,
}: {
  assignment: DogGoalAssignment;
  dogName: string;
  /** Names of the goal's exercises by id, for the next one to polish. */
  exerciseNames: ReadonlyMap<string, string>;
}) {
  const { t, i18n } = useTranslation();
  const [today] = useState(() => new Date());
  const locale = i18n.resolvedLanguage ?? "cs";
  const examDate = assignment.examDate ? parseISO(assignment.examDate) : null;
  const days = examDate
    ? differenceInCalendarDays(examDate, startOfDay(today))
    : -1;
  const shownDays = Math.round(useCountUp(Math.max(days, 0)));
  if (!examDate || days < 0) return null;
  const total = assignment.exercises.length;
  const mastered = assignment.exercises.filter(
    (exercise) => exercise.status === "mastered",
  ).length;
  const ready = total > 0 && mastered === total;
  const examDay = days === 0;
  const next = assignment.exercises.find(
    (exercise) => exercise.status !== "mastered",
  );
  const unit =
    new Intl.NumberFormat(locale, {
      style: "unit",
      unit: "day",
      unitDisplay: "long",
    })
      .formatToParts(days)
      .find((part) => part.type === "unit")?.value ?? "";
  const hint = examDay
    ? t(($) => $.exam.dayHint)
    : ready
      ? t(($) => $.exam.readyHint, { name: dogName })
      : days <= 14 && next
        ? t(($) => $.exam.closeHint, {
            name: exerciseNames.get(next.exerciseId) ?? "",
          })
        : t(($) => $.exam.farHint, { count: total - mastered });

  return (
    <section
      aria-label={t(($) => $.exam.countdown)}
      className={cn(
        "relative flex flex-col gap-4 rounded-xl p-3",
        examDay ? "highlight-surface" : "bg-accent-soft/40",
      )}
    >
      {examDay && <Burst />}
      <div className="flex items-center gap-4">
        <div className="flex size-16 shrink-0 animate-pop flex-col items-center justify-center rounded-full bg-accent text-accent-foreground">
          {examDay ? (
            <Flag className="size-7" aria-hidden="true" />
          ) : (
            <>
              <span className="text-2xl leading-none font-semibold tabular-nums">
                {shownDays}
              </span>
              <span className="text-xs">{unit}</span>
            </>
          )}
        </div>
        <div className="flex min-w-0 flex-col">
          <span className="text-sm leading-6 text-muted">
            {examDay ? t(($) => $.exam.today) : t(($) => $.exam.until)}
          </span>
          <span className="font-medium">
            {assignment.examName ?? t(($) => $.exam.defaultName)}
          </span>
          <span className="text-sm leading-6 text-muted">
            {new Intl.DateTimeFormat(locale, {
              day: "numeric",
              month: "long",
              year: "numeric",
            }).format(examDate)}
          </span>
        </div>
        {!examDay && (
          <Chip color="accent" size="sm" className="ml-auto self-start">
            <Flag className="size-3" aria-hidden="true" />
            <Chip.Label>{t(($) => $.exam.chip, { count: days })}</Chip.Label>
          </Chip>
        )}
      </div>
      {total > 0 && (
        <Meter value={mastered} maxValue={total} color="accent">
          <Label>{t(($) => $.exam.readiness)}</Label>
          <Meter.Output>
            {t(($) => $.exam.mastered, { mastered, total })}
          </Meter.Output>
          <Meter.Track>
            <Meter.Fill />
          </Meter.Track>
        </Meter>
      )}
      <p
        className={cn(
          "text-sm leading-6",
          ready || examDay ? "font-medium" : "text-muted",
        )}
      >
        {hint}
      </p>
    </section>
  );
}
