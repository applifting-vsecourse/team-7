import {
  ChevronRight,
  Circle,
  CircleCheck,
  CirclePause,
  Comment,
} from "@gravity-ui/icons";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { RatingStars } from "@/components/RatingStars";
import { displayedExerciseStatus } from "@/entities/dog/lib/exerciseStatus";
import { cn } from "@/lib/utils";

import {
  type SharedExercise,
  type SharedGoal,
} from "@/features/sharing/api/shareQueryOptions";

/** Figma "Shared Exercise Row": status, latest result and note; opens SH4b. */
export function SharedExerciseRow({
  token,
  exercise,
  goalStatus,
}: {
  token: string;
  exercise: SharedExercise;
  goalStatus: SharedGoal["status"];
}) {
  const { t, i18n } = useTranslation();
  const shown = displayedExerciseStatus(goalStatus, exercise.status);
  const last = exercise.lastTraining;
  const StatusIcon =
    shown === "paused"
      ? CirclePause
      : shown === "mastered"
        ? CircleCheck
        : Circle;
  const date =
    last &&
    new Intl.DateTimeFormat(i18n.resolvedLanguage ?? "cs", {
      day: "numeric",
      month: "numeric",
    }).format(new Date(last.completedAt));
  // State by icon and text, never by colour alone.
  const prefix =
    shown === "paused"
      ? t(($) => $.sharing.pausedPrefix)
      : shown === "mastered"
        ? t(($) => $.sharing.masteredPrefix)
        : null;
  const when = date
    ? prefix
      ? `${prefix} · ${t(($) => $.sharing.lastOnLower, { date })}`
      : t(($) => $.sharing.lastOn, { date })
    : prefix
      ? `${prefix} · ${t(($) => $.sharing.noRatingLower)}`
      : t(($) => $.sharing.noRating);
  const nameId = `shared-exercise-${exercise.id}`;
  return (
    <Link
      to="/s/$token/exercises/$exerciseId"
      params={{ token, exerciseId: exercise.id }}
      aria-labelledby={nameId}
      aria-describedby={`${nameId}-meta`}
      className="flex items-start gap-3 rounded-xl p-2 transition-colors outline-none hover:bg-default focus-visible:focus-ring"
    >
      <StatusIcon
        className={cn(
          "mt-1 size-4 shrink-0",
          shown === "mastered" ? "text-success" : "text-muted",
        )}
        aria-hidden="true"
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span
          id={nameId}
          className={cn(
            "text-sm leading-6 font-medium",
            shown === "paused" && "text-muted",
          )}
        >
          {exercise.name}
        </span>
        <span
          id={`${nameId}-meta`}
          className="flex flex-wrap items-center gap-x-2 text-xs leading-5 text-muted"
        >
          <span>{when}</span>
          {last?.rating != null && <RatingStars rating={last.rating} small />}
          {last?.totalAttempts ? (
            <span>
              {t(($) => $.sharing.attempts, {
                successful: last.successfulAttempts ?? 0,
                total: last.totalAttempts,
              })}
            </span>
          ) : null}
        </span>
        {last?.note && (
          <span className="flex gap-1.5 pt-1 text-sm leading-6">
            <Comment
              className="mt-1 size-3.5 shrink-0 text-muted"
              aria-label={t(($) => $.training.note)}
            />
            <span className="min-w-0 whitespace-pre-wrap">{last.note}</span>
          </span>
        )}
      </span>
      <ChevronRight
        className="mt-1 size-4 shrink-0 text-accent"
        aria-hidden="true"
      />
    </Link>
  );
}
