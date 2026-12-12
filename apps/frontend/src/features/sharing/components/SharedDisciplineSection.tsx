import { useTranslation } from "react-i18next";

import { DoneSection } from "@/components/DoneSection";

import { type SharedDiscipline } from "@/features/sharing/api/shareQueryOptions";

import { SharedGoalCard } from "./SharedGoalCard";

export function SharedDisciplineSection({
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
            <SharedGoalCard key={goal.id} token={token} goal={goal} />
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
              <SharedGoalCard key={goal.id} token={token} goal={goal} />
            ))}
          </div>
        </DoneSection>
      )}
    </section>
  );
}
