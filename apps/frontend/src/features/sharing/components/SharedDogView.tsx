import { useEffect, useRef, useState } from "react";
import { ChartLine, CircleCheck, Star } from "@gravity-ui/icons";
import { useTranslation } from "react-i18next";

import { DoneSection } from "@/components/DoneSection";
import { DogAvatar } from "@/entities/dog/components/DogAvatar";
import { DogStat } from "@/entities/dog/components/DogStat";
import { useDogMeta } from "@/entities/dog/hooks/useDogMeta";

import {
  type SharedDiscipline,
  type SharedDog,
  sharedAvatarUrl,
} from "@/features/sharing/api/shareQueryOptions";

import { SharedDisciplineSection } from "./SharedDisciplineSection";
import { SharedFooter } from "./SharedFooter";
import { SharedRibbon } from "./SharedRibbon";
import { SharedState } from "./SharedState";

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
            <SharedDisciplineSection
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
                  <SharedDisciplineSection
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
      <SharedFooter token={token} preview={data.viewer.isOwner} />
    </>
  );
}
