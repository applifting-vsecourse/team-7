import { toast } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { DeleteDialog } from "@/components/DeleteDialog";
import { PresenceItem } from "@/components/PresenceItem";
import type { DisciplineDog } from "@/entities/discipline/api/disciplinesQueryOptions";
import type { Dog } from "@/entities/dog/api/dogsQueryOptions";
import { DogAvatar } from "@/entities/dog/components/DogAvatar";

import { useDialogState } from "@/features/disciplines/hooks/useDialogState";
import { useClearDisciplineSelection } from "@/features/disciplines/hooks/useLibraryMutations";

import { type Totals, DogProgress } from "./DogProgress";
import { ItemMenu } from "./ItemMenu";

export function DogRow({
  discipline,
  dog,
  avatarDog,
  ...totals
}: Totals & {
  discipline: { id: string; name: string };
  dog: DisciplineDog;
  avatarDog: Dog;
}) {
  const { t } = useTranslation();
  const { dialog, open, close, onOpenChange } = useDialogState<"remove">();
  const clearSelection = useClearDisciplineSelection();
  const names = { discipline: discipline.name, dog: dog.name };

  return (
    <PresenceItem className="flex items-center gap-3">
      <DogAvatar dog={avatarDog} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm leading-6">{dog.name}</span>
        <DogProgress dog={dog} {...totals} />
      </div>
      <ItemMenu
        label={t(($) => $.disciplines.dogActions, { name: dog.name })}
        deleteLabel={t(($) => $.disciplines.removeFromDog)}
        onDelete={() => {
          clearSelection.reset();
          open("remove");
        }}
      />
      <DeleteDialog
        isOpen={dialog === "remove"}
        onOpenChange={onOpenChange}
        title={t(($) => $.disciplines.removeDialog.title, names)}
        body={t(($) => $.disciplines.removeDialog.body, names)}
        affectedDogCount={0}
        confirmLabel={t(($) => $.disciplines.removeDialog.confirm)}
        isPending={clearSelection.isPending}
        isError={clearSelection.isError}
        onConfirm={() =>
          clearSelection.mutate(
            { disciplineId: discipline.id, dogId: dog.id },
            {
              onSuccess: () => {
                close();
                toast.success(t(($) => $.disciplines.removedToast, names));
              },
            },
          )
        }
      />
    </PresenceItem>
  );
}
