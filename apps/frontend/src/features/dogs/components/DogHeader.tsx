import { useState } from "react";
import { Archive, EllipsisVertical, Pencil, TrashBin } from "@gravity-ui/icons";
import {
  Button,
  Description,
  Dropdown,
  Label,
  Modal,
  toast,
} from "@heroui/react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { DeleteDialog } from "@/components/DeleteDialog";
import type { DogProfile } from "@/entities/dog/api/dogProfileQueryOptions";
import { archivedDogsQueryOptions } from "@/entities/dog/api/dogsQueryOptions";
import { DogAvatar } from "@/entities/dog/components/DogAvatar";
import type { DogShareSlots } from "@/entities/dog/DogShareSlots";
import { useDogMeta } from "@/entities/dog/hooks/useDogMeta";
import { useSubscription } from "@/entities/subscription/hooks/useSubscription";

import { useSession } from "@/features/auth/hooks/useSession";
import {
  useArchiveDog,
  useDeleteDog,
  useUpdateDog,
} from "@/features/dogs/hooks/useDogMutations";
import { useRestoreDog } from "@/features/dogs/hooks/useRestoreDog";

import { AddDogForm } from "./AddDogForm";
import { EditDogPhotoDialog } from "./EditDogPhotoDialog";

/** Sharing controls the route composes in (see `DogShareControls`). */

export function DogHeader({
  dog,
  share,
}: {
  dog: DogProfile;
  share?: DogShareSlots;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState<"archive" | "delete" | null>(null);
  const archive = useArchiveDog(dog.id);
  const remove = useDeleteDog(dog.id);
  const action = confirm === "archive" ? archive : remove;
  const restoreDog = useRestoreDog();
  const archived = Boolean(dog.archivedAt);
  const subscription = useSubscription().data;
  const { user } = useSession();
  const archivedDogs = useQuery(archivedDogsQueryOptions(user?.id)).data;
  // On Free the active dog can't be archived while other dogs exist, archived
  // ones included; that would swap the active dog, which only Plus may do.
  const activeOnFree =
    !!subscription &&
    !subscription.isPlus &&
    subscription.activeDogId === dog.id &&
    (subscription.dogs > 1 || !!archivedDogs?.length);
  const save = useUpdateDog(dog.id);
  const showArchivedToast = () => {
    let undoPending = false;
    const toastId = toast.success(
      t(($) => $.dogArchive.archivedToast, { name: dog.name }),
      {
        timeout: 10000,
        actionProps: {
          children: t(($) => $.training.undo),
          // Matches the other undo toasts (DogExerciseView).
          variant: "ghost",
          onPress: () => {
            if (undoPending) return;
            undoPending = true;
            void restoreDog
              .mutateAsync(dog)
              .then(() => toast.close(toastId))
              .catch(() => toast.danger(t(($) => $.dogArchive.restoreError)))
              .finally(() => {
                undoPending = false;
              });
          },
        },
      },
    );
  };
  const meta = useDogMeta(dog);
  return (
    <>
      <div className="flex flex-col gap-4 md:flex-row md:items-start">
        <div className="flex min-w-0 flex-1 items-start gap-4">
          {/* An archived dog is read-only, its photo included. */}
          {archived ? (
            <DogAvatar dog={dog} className="size-14 md:size-16" />
          ) : (
            <EditDogPhotoDialog
              dog={dog}
              avatarClassName="size-14 md:size-16"
            />
          )}
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            {/* Figma SH3 "Title row": the chip wraps under a long name. */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1
                id="dog-heading"
                className="min-w-0 text-3xl leading-9 font-semibold tracking-tight"
              >
                {dog.name}
              </h1>
              {share?.chip}
            </div>
            {meta && <p className="text-sm leading-6 text-muted">{meta}</p>}
          </div>
        </div>
        {/* An archived dog is read-only until it is restored; it can only be
            deleted. */}
        <div className="flex items-center gap-2">
          {share?.button}
          {!archived && (
            <Button
              variant="outline"
              className="flex-1 md:flex-none"
              onPress={() => setEditing(true)}
            >
              <Pencil className="size-4" aria-hidden="true" />
              {t(($) => $.disciplines.edit)}
            </Button>
          )}
          <Dropdown>
            <Button
              variant="ghost"
              isIconOnly
              aria-label={t(($) => $.dogProfile.dogActions)}
            >
              <EllipsisVertical className="size-4" aria-hidden="true" />
            </Button>
            <Dropdown.Popover placement="bottom end" className="min-w-60">
              <Dropdown.Menu
                onAction={(key) => {
                  archive.reset();
                  remove.reset();
                  setConfirm(key as "archive" | "delete");
                }}
              >
                {!archived && (
                  <Dropdown.Item
                    id="archive"
                    textValue={t(($) => $.dogProfile.archive)}
                    className="items-start"
                    isDisabled={activeOnFree}
                  >
                    {/* h-5 = the label's line height, so the icon centres on it. */}
                    <span className="flex h-5 shrink-0 items-center">
                      <Archive
                        className="size-4 text-muted"
                        aria-hidden="true"
                      />
                    </span>
                    <div className="flex flex-col">
                      <Label>{t(($) => $.dogProfile.archive)}</Label>
                      <Description>
                        {activeOnFree
                          ? t(($) => $.limits.activeDogArchive)
                          : t(($) => $.dogProfile.archiveHint)}
                      </Description>
                    </div>
                  </Dropdown.Item>
                )}
                <Dropdown.Item
                  id="delete"
                  variant="danger"
                  textValue={t(($) => $.disciplines.delete)}
                  className="items-start"
                >
                  <span className="flex h-5 shrink-0 items-center">
                    <TrashBin
                      className="size-4 text-danger"
                      aria-hidden="true"
                    />
                  </span>
                  <div className="flex flex-col">
                    <Label>{t(($) => $.disciplines.delete)}</Label>
                    <Description>
                      {t(($) => $.dogProfile.deleteHint)}
                    </Description>
                  </div>
                </Dropdown.Item>
              </Dropdown.Menu>
            </Dropdown.Popover>
          </Dropdown>
        </div>
      </div>
      <Modal.Backdrop
        isOpen={editing}
        onOpenChange={(open) => {
          if (!save.isPending) setEditing(open);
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
            {editing && (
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
                onCancel={() => setEditing(false)}
                onSubmit={async (values) => {
                  await save.mutateAsync(values);
                  setEditing(false);
                }}
              />
            )}
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
      {confirm && (
        <DeleteDialog
          isOpen
          onOpenChange={(open) => {
            if (!open) setConfirm(null);
          }}
          title={
            confirm === "archive"
              ? t(($) => $.dogProfile.archiveTitle, { name: dog.name })
              : t(($) => $.dogProfile.deleteTitle, { name: dog.name })
          }
          body={
            confirm === "archive"
              ? t(($) => $.dogProfile.archiveHint)
              : t(($) => $.dogProfile.deleteHint)
          }
          affectedDogCount={0}
          isPending={action.isPending}
          isError={action.isError}
          confirmLabel={
            confirm === "archive" ? t(($) => $.dogProfile.archive) : undefined
          }
          isDestructive={confirm === "delete"}
          onConfirm={async () => {
            try {
              await action.mutateAsync();
              if (confirm === "archive") showArchivedToast();
              await navigate({ to: "/overview" });
            } catch {
              /* Show error in the dialog. */
            }
          }}
        />
      )}
    </>
  );
}
