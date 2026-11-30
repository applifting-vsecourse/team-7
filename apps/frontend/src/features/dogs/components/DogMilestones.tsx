import { CircleCheck, Flag, Gift, Medal } from "@gravity-ui/icons";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { pluralForm } from "@/lib/plural";

import { useSession } from "@/features/auth/hooks/useSession";

import {
  type DogMilestone,
  type DogMilestones as DogMilestonesData,
  dogMilestonesQueryOptions,
} from "../api/dogMilestonesQueryOptions";
import { QueryFeedback } from "./QueryFeedback";

const icons = {
  trainings: { icon: CircleCheck, color: "text-success" },
  goal: { icon: Flag, color: "text-warning" },
  anniversary: { icon: Gift, color: "text-accent" },
};

/** US-009: the dog's milestones as a timeline, newest first. */
export function DogMilestones({ dogId }: { dogId: string }) {
  const { t } = useTranslation();
  const { user } = useSession();
  const query = useQuery(dogMilestonesQueryOptions(user?.id, dogId));
  return (
    <section
      className="flex flex-col gap-4"
      aria-labelledby="dog-milestones-heading"
    >
      <div className="flex items-center gap-3">
        <Medal className="size-5 shrink-0 text-accent" aria-hidden="true" />
        <h2
          id="dog-milestones-heading"
          className="text-xl leading-7 font-semibold tracking-tight"
        >
          {t(($) => $.milestones.title)}
        </h2>
      </div>
      {query.data ? (
        <MilestoneTimeline data={query.data} />
      ) : (
        <QueryFeedback
          query={query}
          errorMessage={t(($) => $.milestones.loadError)}
        />
      )}
    </section>
  );
}

/** The next-milestone line and the timeline, or the empty state. */
export function MilestoneTimeline({ data }: { data: DogMilestonesData }) {
  const { t, i18n } = useTranslation();
  const date = new Intl.DateTimeFormat(i18n.resolvedLanguage ?? "cs", {
    day: "numeric",
    month: "numeric",
    year: "numeric",
  });
  const label = (milestone: DogMilestone) => {
    if (milestone.kind === "goal") {
      return t(($) => $.milestones.goal, { name: milestone.goal.name });
    }
    if (milestone.kind === "trainings") {
      return milestone.count === 1
        ? t(($) => $.milestones.firstTraining)
        : t(($) => $.milestones.training, { count: milestone.count });
    }
    const years = milestone.months / 12;
    return milestone.months < 12
      ? t(($) => $.milestones.months[pluralForm(milestone.months)], {
          count: milestone.months,
        })
      : t(($) => $.milestones.years[pluralForm(years)], { count: years });
  };
  if (data.items.length === 0) {
    return (
      <p className="animate-enter text-sm leading-6 text-muted">
        {t(($) => $.milestones.empty)}
      </p>
    );
  }
  return (
    <>
      <p className="text-sm leading-6 text-muted">
        {t(($) => $.milestones.next[pluralForm(data.next.remaining)], {
          target: data.next.count,
          count: data.next.remaining,
        })}
      </p>
      <ol className="flex stagger flex-col gap-3">
        {data.items.map((milestone) => {
          const { icon: Icon, color } = icons[milestone.kind];
          return (
            <li
              key={`${milestone.kind}-${milestone.reachedAt}-${label(milestone)}`}
              className="flex items-start gap-3"
            >
              <Icon
                className={`mt-1 size-4 shrink-0 ${color}`}
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1 text-sm leading-6 font-medium">
                {label(milestone)}
              </span>
              <time
                dateTime={milestone.reachedAt}
                className="shrink-0 text-sm leading-6 text-muted"
              >
                {date.format(new Date(milestone.reachedAt))}
              </time>
            </li>
          );
        })}
      </ol>
    </>
  );
}
