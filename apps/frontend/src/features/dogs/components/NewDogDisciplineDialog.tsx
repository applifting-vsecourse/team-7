import { Alert } from "@heroui/react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { LibraryItemDialog } from "@/entities/discipline/components/LibraryItemDialog";
import { useCatalog } from "@/entities/discipline/hooks/useCatalog";
import type { DogProfile } from "@/entities/dog/api/dogProfileQueryOptions";

import { useCreateDogDiscipline } from "@/features/dogs/hooks/useDogDisciplineMutations";

export function NewDogDisciplineDialog({
  dog,
  onClose,
}: {
  dog: DogProfile;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const save = useCreateDogDiscipline(dog.id);
  const catalog = useCatalog();
  return (
    <LibraryItemDialog
      categories={catalog.data}
      isOpen
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={t(($) => $.dogProfile.newDisciplineTitle, { name: dog.name })}
      description={t(($) => $.dogProfile.newDisciplineDescription, {
        name: dog.name,
      })}
      notice={
        <Alert status="accent">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>
              {t(($) => $.dogProfile.newDisciplineNotice, { name: dog.name })}
            </Alert.Title>
          </Alert.Content>
        </Alert>
      }
      labels={{
        name: t(($) => $.disciplines.disciplineForm.name),
        namePlaceholder: t(($) => $.disciplines.disciplineForm.namePlaceholder),
        text: t(($) => $.disciplines.disciplineForm.text),
        textPlaceholder: t(($) => $.disciplines.disciplineForm.textPlaceholder),
      }}
      submitLabel={t(($) => $.dogProfile.createAndAddGoals)}
      isPending={save.isPending}
      onSubmit={async (values) => {
        const discipline = await save.mutateAsync(values);
        onClose();
        await navigate({
          to: "/dogs/$dogId/disciplines/$disciplineId",
          params: { dogId: dog.id, disciplineId: discipline.id },
        });
      }}
    />
  );
}
