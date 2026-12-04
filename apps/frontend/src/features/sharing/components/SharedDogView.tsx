import { useEffect, useRef, useState } from "react";
import {
  ChartLine,
  ChevronRight,
  Circle,
  CircleCheck,
  CirclePause,
  Comment,
  Flag,
  Star,
} from "@gravity-ui/icons";
import { Chip, Separator } from "@heroui/react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { pluralForm } from "@/lib/plural";
import { cn } from "@/lib/utils";

import { DogAvatar } from "@/features/dogs/components/DogAvatar";
import { DogStat } from "@/features/dogs/components/DogStat";
import { DoneSection } from "@/features/dogs/components/DoneSection";
import { useDogMeta } from "@/features/dogs/hooks/useDogMeta";
import { displayedExerciseStatus } from "@/features/dogs/lib/exerciseStatus";
import { RatingStars } from "@/features/events/components/RatingStars";

import {
  type SharedDiscipline,
  type SharedDog,
  type SharedExercise,
  type SharedGoal,
  sharedAvatarUrl,
} from "../api/shareQueryOptions";
import { SharedFooter, SharedRibbon, SharedState } from "./SharedChrome";

const isDone = (discipline: SharedDiscipline) =>
  discipline.completedGoalCount === discipline.goalCount;

/** Figma SH4: a dog's plan and progress as a trainer sees it. */
export function SharedDogView({
  token,
  data,
}: {
  token: string;
  data: SharedDog;
}) {
  const { t, i18n } = useTranslation();
  const { dog, handler, stats, disciplines } = data;
  const meta = useDogMeta(
    dog,
    t(($) => $.sharing.handlerMeta, { name: handler.name }),
  );
  // SH8: once the hero scrolls under the ribbon, the dog moves into it.
  const hero = useRef<HTMLDivElement>(null);
  const [heroHidden, setHeroHidden] = useState(false);
  useEffect(() => {
    const element = hero.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => setHeroHidden(entry ? !entry.isIntersecting : false),
      // The sticky header (4rem) and ribbon cover the top of the viewport.
      { rootMargin: "-120px 0px 0px 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const rating = new Intl.NumberFormat(i18n.resolvedLanguage ?? "cs", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const active = disciplines.filter((item) => !isDone(item));
  const done = disciplines.filter(isDone);
  return (
    <>
      <SharedRibbon token={token} data={data} showDog={heroHidden} />
      <div ref={hero} className="flex items-center gap-4 md:gap-6">
        <DogAvatar
          src={sharedAvatarUrl(token, dog.avatarVersion)}
          className="size-20 md:size-24"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 className="text-3xl leading-tight font-semibold tracking-tight md:text-4xl">
            {dog.name}
          </h1>
          <p className="text-sm leading-6">{meta}</p>
        </div>
      </div>
      {disciplines.length === 0 ? (
        // SH10: nothing assigned yet.
        <SharedState
          icon={<ChartLine className="size-8" aria-hidden="true" />}
          title={t(($) => $.sharing.noPlanTitle, { name: dog.name })}
          description={t(($) => $.sharing.emptyDescription)}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-4 md:gap-x-10">
            <DogStat
              icon={ChartLine}
              value={stats.disciplineCount}
              label={t(($) => $.navigation.disciplines)}
            />
            <DogStat
              icon={CircleCheck}
              tone="success"
              value={t(($) => $.dogProfile.progress, {
                completed: stats.completedGoalCount,
                total: stats.goalCount,
              })}
              label={t(($) => $.dogProfile.completedGoals)}
            />
            <DogStat
              icon={Star}
              tone="warning"
              value={
                stats.averageRating === null
                  ? t(($) => $.dogProfile.noData)
                  : t(($) => $.exerciseDetail.ratingValue, {
                      rating: rating.format(stats.averageRating),
                    })
              }
              label={t(($) => $.sharing.averageRating)}
            />
          </div>
          {active.map((discipline) => (
            <DisciplineSection
              key={discipline.id}
              token={token}
              discipline={discipline}
              rating={rating}
            />
          ))}
          {done.length > 0 && (
            <DoneSection
              defaultExpanded={false}
              title={t(($) => $.dogProfile.doneDisciplines, {
                count: done.length,
              })}
            >
              <div className="flex flex-col gap-10 pt-4">
                {done.map((discipline) => (
                  <DisciplineSection
                    key={discipline.id}
                    token={token}
                    discipline={discipline}
                    rating={rating}
                  />
                ))}
              </div>
            </DoneSection>
          )}
        </>
      )}
      <SharedFooter />
    </>
  );
}

function DisciplineSection({
  token,
  discipline,
  rating,
}: {
  token: string;
  discipline: SharedDiscipline;
  rating: Intl.NumberFormat;
}) {
  const { t } = useTranslation();
  const headingId = `shared-discipline-${discipline.id}`;
  const active = discipline.goals.filter((goal) => goal.status !== "completed");
  const done = discipline.goals.filter((goal) => goal.status === "completed");
  const summary = [
    t(($) => $.sharing.disciplineSummary, {
      completed: discipline.completedGoalCount,
      total: discipline.goalCount,
    }),
    discipline.averageRating !== null &&
      t(($) => $.sharing.disciplineRating, {
        rating: rating.format(discipline.averageRating),
      }),
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2
          id={headingId}
          className="text-2xl leading-8 font-semibold tracking-tight"
        >
          {discipline.name}
        </h2>
        <p className="text-sm leading-6">{summary}</p>
      </div>
      {active.length > 0 && (
        <div className="flex flex-col gap-4">
          {active.map((goal) => (
            <GoalCard key={goal.id} token={token} goal={goal} />
          ))}
        </div>
      )}
      {done.length > 0 && (
        <DoneSection
          defaultExpanded={active.length === 0}
          title={t(($) => $.sharing.doneGoals, { count: done.length })}
        >
          <div className="flex flex-col gap-4">
            {done.map((goal) => (
              <GoalCard key={goal.id} token={token} goal={goal} />
            ))}
          </div>
        </DoneSection>
      )}
    </section>
  );
}

/** Figma "Shared Goal": a goal card with the dog's exercises, read-only. */
function GoalCard({ token, goal }: { token: string; goal: SharedGoal }) {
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
                <ExerciseRow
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

/** Figma "Shared Exercise Row": status, latest result and note; opens SH4b. */
function ExerciseRow({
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
