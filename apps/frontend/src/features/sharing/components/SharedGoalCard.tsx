import { CircleCheck, CirclePause, Flag } from "@gravity-ui/icons";
import { Chip, Separator } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { pluralForm } from "@/lib/plural";
import { cn } from "@/lib/utils";

import { type SharedGoal } from "@/features/sharing/api/shareQueryOptions";

import { SharedExerciseRow } from "./SharedExerciseRow";

/** Figma "Shared Goal": a goal card with the dog's exercises, read-only. */
export function SharedGoalCard({
  token,
  goal,
}: {
  token: string;
  goal: SharedGoal;
}) {
  const { t } = useTranslation();
  const completed = goal.status === "completed";
  const paused = goal.status === "paused";
  return (
    <article
      aria-label={goal.name}
      className={cn(
        "flex flex-col gap-3 rounded-2xl p-4 shadow-surface",
        completed ? "bg-event-tile-success" : "bg-background",
      )}
    >
      <div className="flex items-start gap-3">
        {completed ? (
          <CircleCheck
            className="mt-1 size-5 shrink-0 text-success"
            aria-hidden="true"
          />
        ) : paused ? (
          <CirclePause
            className="mt-1 size-5 shrink-0 text-muted"
            aria-hidden="true"
          />
        ) : (
          <Flag
            className="mt-1 size-5 shrink-0 text-warning"
            aria-hidden="true"
          />
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h3 className="text-base leading-7 font-medium tracking-tight">
            {goal.name}
          </h3>
          <p className="text-sm leading-6 text-muted">
            {t(
              ($) => $.sharing.exerciseCount[pluralForm(goal.exercises.length)],
              { count: goal.exercises.length },
            )}
          </p>
          {completed && (
            <Chip color="success" variant="primary" size="sm" className="w-fit">
              <CircleCheck className="size-3" aria-hidden="true" />
              <Chip.Label>{t(($) => $.dogProfile.done)}</Chip.Label>
            </Chip>
          )}
          {paused && (
            <Chip size="sm" className="w-fit">
              <CirclePause className="size-3" aria-hidden="true" />
              <Chip.Label>{t(($) => $.status.paused)}</Chip.Label>
            </Chip>
          )}
        </div>
      </div>
      {goal.exercises.length > 0 && (
        <>
          <Separator />
          <ul className="-mx-2 flex flex-col gap-2">
            {goal.exercises.map((exercise) => (
              <li key={exercise.id}>
                <SharedExerciseRow
                  token={token}
                  exercise={exercise}
                  goalStatus={goal.status}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </article>
  );
}
