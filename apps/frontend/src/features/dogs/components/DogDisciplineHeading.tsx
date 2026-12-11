import { EllipsisVertical } from "@gravity-ui/icons";
import { Button, Dropdown, Label } from "@heroui/react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { pluralForm } from "@/lib/plural";
import { transitionName } from "@/lib/utils";

import type { DisciplineDetail } from "@/features/disciplines/api/disciplinesQueryOptions";
import type { DogProfile } from "@/features/dogs/api/dogProfileQueryOptions";

type Props = {
  dog: DogProfile;
  discipline: DisciplineDetail;
  archived: boolean;
  activeCount: number;
  pausedCount: number;
  onRemove: () => void;
};

export function DogDisciplineHeading({
  dog,
  discipline,
  archived,
  activeCount,
  pausedCount,
  onRemove,
}: Props) {
  const { t } = useTranslation();
  return (
    <>
      <nav
        aria-label={t(($) => $.disciplines.breadcrumbs)}
        className="flex min-w-0 items-center gap-2 text-sm"
      >
        <Link
          to="/dogs/$dogId"
          params={{ dogId: dog.id }}
          className="max-w-breadcrumb-item truncate text-muted hover:text-foreground"
        >
          {dog.name}
        </Link>
        <span aria-hidden="true">›</span>
        <span aria-current="page" className="min-w-0 truncate">
          {discipline.name}
        </span>
      </nav>
      <div className="flex flex-col gap-2">
        <div className="flex items-start gap-4">
          <h1
            id="dog-discipline-heading"
            className="min-w-0 flex-1 text-3xl leading-9 font-semibold tracking-tight"
          >
            <span
              className="inline-block"
              style={transitionName("discipline", discipline.id)}
            >
              {discipline.name}
            </span>
          </h1>
          {!archived && (
            <Dropdown>
              <Button
                isIconOnly
                variant="secondary"
                aria-label={t(($) => $.disciplines.actions)}
              >
                <EllipsisVertical className="size-4" aria-hidden="true" />
              </Button>
              <Dropdown.Popover placement="bottom end" className="min-w-60">
                <Dropdown.Menu onAction={onRemove}>
                  <Dropdown.Item
                    id="remove"
                    variant="danger"
                    textValue={t(($) => $.dogProfile.removeDiscipline)}
                  >
                    <Label>{t(($) => $.dogProfile.removeDiscipline)}</Label>
                  </Dropdown.Item>
                </Dropdown.Menu>
              </Dropdown.Popover>
            </Dropdown>
          )}
        </div>
        <p className="text-base leading-7 text-muted">
          {/* Figma S2: "…, 1 je pozastavený." */}
          {pausedCount
            ? t(($) => $.status.disciplineSubtitle[pluralForm(pausedCount)], {
                name: dog.name,
                // Paused and completed goals aren't being trained.
                selected: activeCount,
                total: discipline.goals.length,
                count: pausedCount,
              })
            : t(($) => $.dogProfile.disciplineSubtitle, {
                name: dog.name,
                selected: activeCount,
                total: discipline.goals.length,
              })}
        </p>
      </div>
    </>
  );
}
