import { useTranslation } from "react-i18next";

import { LibraryItemDialog } from "@/features/disciplines/components/LibraryItemDialog";
import type { LibraryItemValues } from "@/features/disciplines/schemas/libraryItemSchema";
import type { CreateDogDisciplineItem } from "@/features/dogs/hooks/useDogDisciplineActions";

type Props = {
  creating: CreateDogDisciplineItem;
  isPending: boolean;
  onClose: () => void;
  onSubmit: (values: LibraryItemValues) => Promise<void>;
};

export function CreateDogDisciplineItemDialog({
  creating,
  isPending,
  onClose,
  onSubmit,
}: Props) {
  const { t } = useTranslation();
  return (
    <LibraryItemDialog
      withSteps={creating.type === "exercise"}
      isOpen
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={
        creating.type === "goal"
          ? t(($) => $.disciplines.goalForm.createTitle)
          : t(($) => $.disciplines.exerciseForm.createTitle)
      }
      labels={
        creating.type === "goal"
          ? {
              name: t(($) => $.disciplines.goalForm.name),
              namePlaceholder: t(($) => $.disciplines.goalForm.namePlaceholder),
              text: t(($) => $.disciplines.goalForm.text),
              textPlaceholder: t(($) => $.disciplines.goalForm.textPlaceholder),
            }
          : {
              name: t(($) => $.disciplines.exerciseForm.name),
              namePlaceholder: t(
                ($) => $.disciplines.exerciseForm.namePlaceholder,
              ),
              text: t(($) => $.disciplines.exerciseForm.text),
              textPlaceholder: t(
                ($) => $.disciplines.exerciseForm.textPlaceholder,
              ),
            }
      }
      submitLabel={t(($) => $.disciplines.save)}
      isPending={isPending}
      onSubmit={onSubmit}
    />
  );
}
