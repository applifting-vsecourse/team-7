import { toast } from "@heroui/react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { ROUTES } from "@/app/routes";
import { LibraryItemDialog } from "@/entities/discipline/components/LibraryItemDialog";
import { useCatalog } from "@/entities/discipline/hooks/useCatalog";
import {
  useCreateDiscipline,
  useUpdateDiscipline,
} from "@/entities/discipline/hooks/useLibraryMutations";

import { type DialogState } from "./libraryDialogState";

/** "Nová disciplína" / "Upravit disciplínu". A new discipline opens its detail. */
export function DisciplineDialog({
  discipline,
  ...state
}: DialogState & {
  discipline?: {
    id: string;
    name: string;
    description: string | null;
    category: string | null;
  };
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const create = useCreateDiscipline();
  const update = useUpdateDiscipline();
  const catalog = useCatalog();

  return (
    <LibraryItemDialog
      {...state}
      title={
        discipline
          ? t(($) => $.disciplines.disciplineForm.editTitle)
          : t(($) => $.disciplines.disciplineForm.createTitle)
      }
      description={
        discipline
          ? undefined
          : t(($) => $.disciplines.disciplineForm.description)
      }
      labels={{
        name: t(($) => $.disciplines.disciplineForm.name),
        namePlaceholder: t(($) => $.disciplines.disciplineForm.namePlaceholder),
        text: t(($) => $.disciplines.disciplineForm.text),
        textPlaceholder: t(($) => $.disciplines.disciplineForm.textPlaceholder),
      }}
      categories={catalog.data}
      submitLabel={
        discipline
          ? t(($) => $.disciplines.save)
          : t(($) => $.disciplines.disciplineForm.submit)
      }
      defaultValues={
        discipline && {
          name: discipline.name,
          text: discipline.description ?? "",
          category: discipline.category ?? "",
        }
      }
      isPending={create.isPending || update.isPending}
      onSubmit={async (values) => {
        const saved = discipline
          ? await update.mutateAsync({ id: discipline.id, values })
          : await create.mutateAsync(values);
        state.onOpenChange(false);
        if (!discipline) {
          // The dialog closes and the page changes, so confirm what happened.
          toast.success(
            t(($) => $.disciplines.createdToast, { name: values.name }),
          );
          await navigate({
            to: ROUTES.discipline,
            params: { disciplineId: saved.id },
          });
        }
      }}
    />
  );
}
