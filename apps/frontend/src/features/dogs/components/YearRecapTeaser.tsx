import { useState } from "react";
import { CrownDiamond, Play } from "@gravity-ui/icons";
import { Button } from "@heroui/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { useSession } from "@/features/auth/hooks/useSession";

import { dogYearRecapQueryOptions } from "../api/dogYearRecapQueryOptions";
import { YearRecapStory } from "./YearRecapStory";

/** US-016: in December and January, the dog's year as a story to play. */
export function YearRecapTeaser({
  dogId,
  dogName,
}: {
  dogId: string;
  dogName: string;
}) {
  const { t } = useTranslation();
  const { user } = useSession();
  const query = useQuery(dogYearRecapQueryOptions(user?.id, dogId));
  const [open, setOpen] = useState(false);
  const recap = query.data;
  if (!recap) return null;
  return (
    <>
      <article className="glow relative flex animate-enter flex-col gap-4 rounded-2xl p-4 shadow-card highlight-surface md:p-5">
        <div className="flex items-start gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <CrownDiamond className="size-6 animate-pop" aria-hidden="true" />
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="text-xl leading-7 font-semibold tracking-tight">
              {t(($) => $.yearRecap.title, { name: dogName, year: recap.year })}
            </h2>
            <p className="text-base leading-7">
              {t(($) => $.yearRecap.teaser, {
                trainings: recap.trainings,
                goals: recap.goals.length,
              })}
            </p>
          </div>
        </div>
        <Button
          variant="secondary"
          className="self-start"
          onPress={() => setOpen(true)}
        >
          <Play className="size-4" aria-hidden="true" />
          {t(($) => $.yearRecap.play)}
        </Button>
      </article>
      {open && (
        <YearRecapStory
          recap={recap}
          dogName={dogName}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
