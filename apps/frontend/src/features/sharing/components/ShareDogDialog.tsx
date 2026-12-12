import { useState } from "react";
import { Link as LinkIcon, LinkSlash } from "@gravity-ui/icons";
import { Button, Modal } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { DeleteDialog } from "@/components/DeleteDialog";
import type { DogProfile } from "@/entities/dog/api/dogProfileQueryOptions";

import { type DogShare } from "@/features/sharing/api/shareQueryOptions";
import { useCreateDogShare } from "@/features/sharing/hooks/useCreateDogShare";
import { useRevokeDogShare } from "@/features/sharing/hooks/useRevokeDogShare";

import { ShareActiveLink } from "./ShareActiveLink";
import { ShareIntro } from "./ShareIntro";

/**
 * Figma SH2 (no link yet), SH3 (link active), SH7b (archived dog) and SH10
 * (dog without a plan), plus the SH5 confirmation before the link is revoked.
 */
export function ShareDogDialog({
  dog,
  share,
  onClose,
}: {
  dog: DogProfile;
  share: DogShare | null;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const archived = Boolean(dog.archivedAt);
  const [confirming, setConfirming] = useState(false);
  const create = useCreateDogShare(dog.id);
  const revoke = useRevokeDogShare(dog.id);
  const noPlan = dog.disciplines.every((item) => item.goalCount === 0);
  return (
    <>
      <Modal.Backdrop
        isOpen={!confirming}
        onOpenChange={(open) => {
          if (!open && !create.isPending) onClose();
        }}
        isDismissable={!create.isPending}
      >
        <Modal.Container scroll="outside">
          <Modal.Dialog className="sm:max-w-160">
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading className="text-2xl font-semibold tracking-tight">
                {t(($) => $.sharing.dialogTitle, { name: dog.name })}
              </Modal.Heading>
            </Modal.Header>
            {share ? (
              <ShareActiveLink
                share={share}
                dogName={dog.name}
                archived={archived}
                dateFormatter={
                  new Intl.DateTimeFormat(i18n.resolvedLanguage ?? "cs", {
                    day: "numeric",
                    month: "numeric",
                    year: "numeric",
                  })
                }
              />
            ) : (
              <ShareIntro
                dogName={dog.name}
                noPlan={noPlan}
                isError={create.isError}
              />
            )}
            <Modal.Footer className="flex-wrap">
              {share ? (
                <>
                  <Button
                    variant="danger-soft"
                    className="flex-auto sm:flex-none"
                    onPress={() => {
                      revoke.reset();
                      setConfirming(true);
                    }}
                  >
                    <LinkSlash className="size-4" aria-hidden="true" />
                    {t(($) => $.sharing.stop)}
                  </Button>
                  <Button
                    variant="secondary"
                    className="flex-auto sm:flex-none"
                    onPress={onClose}
                  >
                    {t(($) => $.sharing.done)}
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="secondary"
                    className="flex-auto sm:flex-none"
                    isDisabled={create.isPending}
                    onPress={onClose}
                  >
                    {t(($) => $.sharing.close)}
                  </Button>
                  <Button
                    className="flex-auto sm:flex-none"
                    isPending={create.isPending}
                    isDisabled={create.isPending}
                    onPress={() => create.mutate()}
                  >
                    <LinkIcon className="size-4" aria-hidden="true" />
                    {t(($) => $.sharing.createLink)}
                  </Button>
                </>
              )}
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
      {/* SH5: the kit's confirmation, like deleting. */}
      <DeleteDialog
        isOpen={confirming}
        onOpenChange={(open) => {
          if (!open) setConfirming(false);
        }}
        title={t(($) => $.sharing.stopTitle, { name: dog.name })}
        body={t(($) => $.sharing.stopBody)}
        affectedDogCount={0}
        showIrreversible={false}
        cancelLabel={t(($) => $.sharing.keep)}
        confirmLabel={t(($) => $.sharing.stop)}
        isPending={revoke.isPending}
        isError={revoke.isError}
        onConfirm={() =>
          revoke.mutate(undefined, {
            onSuccess: () => {
              setConfirming(false);
              onClose();
            },
          })
        }
      />
    </>
  );
}
