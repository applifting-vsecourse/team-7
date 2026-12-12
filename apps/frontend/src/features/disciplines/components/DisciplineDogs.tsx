import { useId } from "react";
import { useTranslation } from "react-i18next";

import { DogIcon } from "@/components/DogIcon";
import { PresenceList } from "@/components/PresenceList";
import type { DisciplineDog } from "@/entities/discipline/api/disciplinesQueryOptions";
import { useDogs } from "@/entities/dog/hooks/useDogs";

import { useSession } from "@/features/auth/hooks/useSession";

import { type Totals } from "./DogProgress";
import { DogRow } from "./DogRow";

/** Dogs that picked at least one goal of the discipline, with how much of it. */
export function DisciplineDogs({
  discipline,
  dogs,
  ...totals
}: Totals & {
  discipline: { id: string; name: string };
  dogs: DisciplineDog[];
}) {
  const { t } = useTranslation();
  const headingId = useId();
  const { user } = useSession();
  // The avatar comes from the dogs list (already loaded by the sidebar), which
  // is the query a photo change refreshes.
  const { data: ownDogs } = useDogs(user?.id);
  const dogsById = new Map(ownDogs?.map((dog) => [dog.id, dog]));

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-6">
      <h2
        id={headingId}
        className="text-lg leading-7 font-semibold tracking-tight"
      >
        {t(($) => $.disciplines.dogs)}
      </h2>
      <PresenceList
        empty={
          <p className="flex animate-enter items-start gap-1 text-sm leading-6 text-muted">
            <DogIcon className="mt-1 size-4 shrink-0" aria-hidden="true" />
            {t(($) => $.disciplines.dogsEmpty)}
          </p>
        }
        className="flex flex-col gap-2"
      >
        {dogs.map((dog) => (
          <DogRow
            key={dog.id}
            discipline={discipline}
            dog={dog}
            avatarDog={dogsById.get(dog.id) ?? dog}
            {...totals}
          />
        ))}
      </PresenceList>
    </section>
  );
}
