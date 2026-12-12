import { Archive } from "@gravity-ui/icons";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { PresenceItem } from "@/components/PresenceItem";
import { PresenceList } from "@/components/PresenceList";

import { useSession } from "@/features/auth/hooks/useSession";
import { EmptyState } from "@/features/disciplines/components/EmptyState";

import { archivedDogsQueryOptions } from "../api/dogsQueryOptions";
import { ArchivedDogCard } from "./ArchivedDogCard";
import { QueryFeedback } from "./QueryFeedback";

export function ArchivedDogs() {
  const { t } = useTranslation();
  const { user } = useSession();
  const query = useQuery(archivedDogsQueryOptions(user?.id));
  const isEmpty = query.data?.length === 0;
  return (
    <>
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <Archive className="size-7 shrink-0" aria-hidden="true" />
          <h1
            id="archive-heading"
            className="text-3xl leading-9 font-semibold tracking-tight"
          >
            {t(($) => $.dogArchive.title)}
          </h1>
        </div>
        {query.data && !isEmpty && (
          <p className="text-base leading-7">{t(($) => $.dogArchive.intro)}</p>
        )}
      </div>
      <QueryFeedback query={query} />
      {query.data && (
        <PresenceList
          empty={
            <EmptyState
              icon={Archive}
              title={t(($) => $.dogArchive.emptyTitle)}
              description={t(($) => $.dogArchive.emptyDescription)}
            />
          }
          className="flex w-full max-w-3xl flex-col gap-3"
        >
          {query.data.map((dog) => (
            <PresenceItem key={dog.id}>
              <ArchivedDogCard dog={dog} />
            </PresenceItem>
          ))}
        </PresenceList>
      )}
    </>
  );
}
