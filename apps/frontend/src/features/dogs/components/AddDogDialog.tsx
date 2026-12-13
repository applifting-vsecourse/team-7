import { Modal, toast } from "@heroui/react";
import { useNavigate } from "@tanstack/react-router";
import { useAtom } from "jotai";
import { useTranslation } from "react-i18next";

import { ROUTES } from "@/app/routes";
import { DiscardChangesDialog } from "@/components/DiscardChangesDialog";
import { addDogDialogOpenAtom } from "@/entities/dog/atoms/addDogDialogOpenAtom";
import { subscriptionError } from "@/entities/subscription/hooks/subscriptionError";
import {
  usePlusOffer,
  useSubscription,
} from "@/entities/subscription/hooks/useSubscription";
import { useDiscardGuard } from "@/hooks/useDiscardGuard";
import { useTourActions } from "@/hooks/useTourActions";

import { useSession } from "@/features/auth/hooks/useSession";
import { useAddDog } from "@/features/dogs/hooks/useAddDog";

import { AddDogForm, type AddDogValues } from "./AddDogForm";

export function AddDogDialog() {
  const { t } = useTranslation();
  const { user } = useSession();
  const addDog = useAddDog(user?.id);
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useAtom(addDogDialogOpenAtom);
  const tour = useTourActions();
  const subscription = useSubscription().data;
  const offer = usePlusOffer();
  const guard = useDiscardGuard(() => {
    setIsOpen(false);
    addDog.reset();
  });
  const submit = async (values: AddDogValues): Promise<void> => {
    let dog;
    try {
      dog = await addDog.mutateAsync(values);
    } catch (error) {
      if (subscriptionError(error) !== "dogLimit") throw error;
      // Plus is already the highest plan, so there is nothing to offer.
      if (subscription?.isPlus) {
        toast.danger(
          t(($) => $.limits.plusDogLimit, { limit: subscription.dogLimit }),
        );
        return;
      }
      // The offer opens over this dialog, so the form keeps its values, and
      // a started trial saves the dog straight away (Figma M5).
      offer({
        reason: "dogs",
        onSuccess: () =>
          void submit(values).catch(() =>
            toast.danger(t(($) => $.dogs.addError)),
          ),
      });
      return;
    }
    setIsOpen(false);
    // The new dog opens straight away and is active in the sidebar.
    toast.success(t(($) => $.dogs.addedToast, { name: dog.name }));
    void navigate({
      to: ROUTES.dog,
      params: { dogId: dog.id },
    });
    tour.complete("addDog");
  };

  return (
    <Modal.Backdrop
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (addDog.isPending) return;
        if (open) setIsOpen(true);
        else guard.requestClose();
      }}
      isDismissable={!addDog.isPending}
      isKeyboardDismissDisabled={addDog.isPending}
    >
      <Modal.Container size="lg" scroll="outside">
        <Modal.Dialog className="min-w-0 md:max-w-200">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>{t(($) => $.navigation.addDog)}</Modal.Heading>
          </Modal.Header>
          {isOpen && (
            <AddDogForm
              isPending={addDog.isPending}
              onCancel={guard.requestClose}
              onDirtyChange={guard.setIsDirty}
              onSubmit={submit}
            />
          )}
          <DiscardChangesDialog {...guard.discard} />
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
