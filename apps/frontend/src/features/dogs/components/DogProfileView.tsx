import { useState } from "react";
import { Archive, Calendar, ChartLine, CircleCheck } from "@gravity-ui/icons";
import { Alert } from "@heroui/react";
import { useQuery } from "@tanstack/react-query";
import { addWeeks, startOfWeek } from "date-fns";
import { useTranslation } from "react-i18next";

import { DoneSection } from "@/components/DoneSection";
import type { DogProfile } from "@/entities/dog/api/dogProfileQueryOptions";
import { DogStat } from "@/entities/dog/components/DogStat";
import type { DogShareSlots } from "@/entities/dog/DogShareSlots";
import { eventsQueryOptions } from "@/entities/event/api/eventsQueryOptions";
import { useTour } from "@/entities/onboarding/hooks/useTour";
import { pluralForm } from "@/lib/plural";

import { useSession } from "@/features/auth/hooks/useSession";

import { AssignDisciplineButton } from "./AssignDisciplineButton";
import { AssignDisciplineDialog } from "./AssignDisciplineDialog";
import { DogDisciplineCard, isDisciplineDone } from "./DogDisciplineCard";
import { DogHeader } from "./DogHeader";
import { NewDogDisciplineDialog } from "./NewDogDisciplineDialog";
import { RestoreDogButton } from "./RestoreDogButton";

export function DogProfileView({
  dog,
  share,
}: {
  dog: DogProfile;
  share?: DogShareSlots;
}) {
  const { t } = useTranslation();
  const { user } = useSession();
  const [week] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  const events = useQuery(
    eventsQueryOptions(user?.id, {
      from: week.toISOString(),
      to: addWeeks(week, 1).toISOString(),
    }),
  );
  const [dialog, setDialog] = useState<"library" | "create" | "tour" | null>(
    null,
  );
  const tour = useTour();
  const active = dog.disciplines.filter((item) => !isDisciplineDone(item));
  const done = dog.disciplines.filter(isDisciplineDone);
  const total = dog.disciplines.reduce(
    (count, item) => count + item.goalCount,
    0,
  );
  const completed = dog.disciplines.reduce(
    (count, item) => count + item.completedGoalCount,
    0,
  );
  const archived = Boolean(dog.archivedAt);
  // An archived dog is read-only: its history opens, but nothing is assigned.
  const assignButton = (className?: string) =>
    !archived && (
      <AssignDisciplineButton
        className={className}
        onLibrary={() => setDialog("library")}
        onCreate={() => setDialog("create")}
        onPress={
          tour.step === "assignDiscipline" ? () => setDialog("tour") : undefined
        }
      />
    );
  return (
    <>
      {archived && (
        // The kit's accent alert matches the surface panel, hence accent-soft.
        <Alert status="accent" className="animate-enter bg-accent-soft">
          <Alert.Indicator>
            <Archive className="size-4" aria-hidden="true" />
          </Alert.Indicator>
          {/* One restore button: under the text on phones, beside it from sm up. */}
          <Alert.Content className="gap-2 sm:flex-row sm:items-center sm:gap-4">
            <div className="flex min-w-0 flex-1 flex-col">
              <Alert.Title>
                {t(($) => $.dogArchive.archivedTitle, { name: dog.name })}
              </Alert.Title>
              <Alert.Description>
                {share?.isShared
                  ? t(($) => $.sharing.archivedSharedDescription)
                  : t(($) => $.dogArchive.archivedDescription)}
              </Alert.Description>
            </div>
            <RestoreDogButton dog={dog} className="shrink-0" />
          </Alert.Content>
        </Alert>
      )}
      <div className="flex flex-col gap-8">
        <DogHeader dog={dog} share={share} />
        {dog.disciplines.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-4 md:gap-x-10">
            <DogStat
              icon={ChartLine}
              value={dog.disciplines.length}
              label={t(($) => $.navigation.disciplines)}
            />
            <DogStat
              icon={CircleCheck}
              value={t(($) => $.dogProfile.progress, { completed, total })}
              label={t(($) => $.dogProfile.completedGoals)}
              tone="success"
            />
            {/* An archived dog's sessions are hidden, so the count would be 0. */}
            {!archived && (
              <DogStat
                icon={Calendar}
                value={
                  events.data
                    ? events.data.filter((event) => event.dogId === dog.id)
                        .length
                    : t(($) => $.dogProfile.noData)
                }
                label={t(($) => $.dogProfile.weeklyTrainings)}
                tone="warning"
              />
            )}
          </div>
        )}
      </div>
      {dog.disciplines.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <ChartLine className="size-8 text-muted" aria-hidden="true" />
          <h2 className="text-lg leading-7 font-semibold tracking-tight">
            {t(($) => $.dogProfile.emptyTitle, { name: dog.name })}
          </h2>
          <p className="text-sm leading-6 text-muted">
            {t(($) => $.dogProfile.emptyDescription)}
          </p>
          {assignButton()}
        </div>
      ) : (
        <>
          <section
            className="flex flex-col gap-6"
            aria-labelledby="dog-disciplines-heading"
          >
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:gap-3">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <ChartLine
                  className="size-5 shrink-0 text-accent"
                  aria-hidden="true"
                />
                <h2
                  id="dog-disciplines-heading"
                  className="flex-1 text-xl leading-7 font-semibold tracking-tight"
                >
                  {t(($) => $.navigation.disciplines)}
                </h2>
                <p className="text-sm text-muted">
                  {t(
                    ($) =>
                      $.dogProfile.disciplineCount[
                        pluralForm(dog.disciplines.length)
                      ],
                    { count: dog.disciplines.length },
                  )}
                </p>
              </div>
              {assignButton("w-full md:w-auto")}
            </div>
            {active.length > 0 ? (
              <div className="grid stagger grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6 xl:grid-cols-3">
                {active.map((discipline) => (
                  <DogDisciplineCard
                    key={discipline.id}
                    dogId={dog.id}
                    discipline={discipline}
                  />
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted">
                {t(($) => $.dogProfile.allDisciplinesDone)}
              </p>
            )}
          </section>
          {done.length > 0 && (
            <DoneSection
              title={t(($) => $.dogProfile.doneDisciplines, {
                count: done.length,
              })}
            >
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6 xl:grid-cols-3">
                {done.map((discipline) => (
                  <DogDisciplineCard
                    key={discipline.id}
                    dogId={dog.id}
                    discipline={discipline}
                  />
                ))}
              </div>
            </DoneSection>
          )}
        </>
      )}
      {dialog === "library" && (
        <AssignDisciplineDialog dog={dog} onClose={() => setDialog(null)} />
      )}
      {dialog === "create" && (
        <NewDogDisciplineDialog dog={dog} onClose={() => setDialog(null)} />
      )}
      {dialog === "tour" && (
        <AssignDisciplineDialog
          dog={dog}
          onClose={() => setDialog(null)}
          onCustom={() => setDialog("create")}
        />
      )}
    </>
  );
}
