import { Modal } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { DiscardChangesDialog } from "@/components/DiscardChangesDialog";
import type { DogProfile } from "@/entities/dog/api/dogProfileQueryOptions";
import { useDiscardGuard } from "@/hooks/useDiscardGuard";

import { useUpdateDog } from "@/features/dogs/hooks/useDogMutations";

import { AddDogForm } from "./AddDogForm";

export function EditDogDialog({
  dog,
  isOpen,
  onOpenChange,
}: {
  dog: DogProfile;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}) {
  const { t } = useTranslation();
  const save = useUpdateDog(dog.id);
  const guard = useDiscardGuard(() => onOpenChange(false));
  return (
    <Modal.Backdrop
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (save.isPending) return;
        if (open) onOpenChange(true);
        else guard.requestClose();
      }}
      isDismissable={!save.isPending}
      isKeyboardDismissDisabled={save.isPending}
    >
      <Modal.Container scroll="outside">
        <Modal.Dialog>
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>{t(($) => $.dogProfile.editDog)}</Modal.Heading>
          </Modal.Header>
          {isOpen && (
            <AddDogForm
              showPhoto={false}
              defaultValues={{
                name: dog.name,
                breed: dog.breed ?? "",
                birthDate: dog.birthDate?.slice(0, 10) ?? "",
                photo: null,
              }}
              isPending={save.isPending}
              submitLabel={t(($) => $.disciplines.save)}
              errorLabel={t(($) => $.disciplines.saveError)}
              onCancel={guard.requestClose}
              onDirtyChange={guard.setIsDirty}
              onSubmit={async (values) => {
                await save.mutateAsync(values);
                onOpenChange(false);
              }}
            />
          )}
          <DiscardChangesDialog {...guard.discard} />
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
