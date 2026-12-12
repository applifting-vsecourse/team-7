import { ChevronRight } from "@gravity-ui/icons";
import { Link } from "@tanstack/react-router";
import { parseISO } from "date-fns";
import { useTranslation } from "react-i18next";

import { ROUTES } from "@/app/routes";
import { type Dog } from "@/entities/dog/api/dogsQueryOptions";
import { DogAvatar } from "@/entities/dog/components/DogAvatar";
import { useDogMeta } from "@/entities/dog/hooks/useDogMeta";

import { RestoreDogButton } from "./RestoreDogButton";

export function ArchivedDogCard({ dog }: { dog: Dog }) {
  const { t, i18n } = useTranslation();
  const meta = useDogMeta(
    dog,
    dog.archivedAt
      ? t(($) => $.dogArchive.archivedOn, {
          date: new Intl.DateTimeFormat(i18n.resolvedLanguage ?? "cs").format(
            parseISO(dog.archivedAt),
          ),
        })
      : null,
  );
  return (
    <article className="flex flex-col gap-3 rounded-2xl bg-background p-4 shadow-card sm:flex-row sm:items-center sm:gap-4">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <DogAvatar dog={dog} className="size-12" />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          {/* Only the name links to the detail; the restore button sits outside it. */}
          <h2 className="text-xl leading-7 font-semibold tracking-tight">
            <Link
              to={ROUTES.dog}
              params={{ dogId: dog.id }}
              className="inline-flex max-w-full items-center gap-1 rounded-sm outline-none focus-visible:focus-ring"
            >
              <span className="min-w-0">{dog.name}</span>
              <ChevronRight
                className="size-4 shrink-0 text-muted"
                aria-hidden="true"
              />
            </Link>
          </h2>
          {meta && <p className="text-sm leading-6 text-muted">{meta}</p>}
        </div>
      </div>
      <RestoreDogButton
        dog={dog}
        variant="secondary"
        className="w-full sm:w-auto"
      />
    </article>
  );
}
