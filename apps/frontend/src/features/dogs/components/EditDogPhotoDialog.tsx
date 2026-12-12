import { useState } from "react";
import { Button, Form, Modal } from "@heroui/react";
import { useTranslation } from "react-i18next";

import type { Dog } from "@/entities/dog/api/dogsQueryOptions";
import { DogAvatar } from "@/entities/dog/components/DogAvatar";

import type { DogPhoto } from "@/features/dogs/api/dogPhotos";
import {
  useRemoveDogPhoto,
  useUpdateDogPhoto,
} from "@/features/dogs/hooks/useDogPhotoMutations";

import { DogPhotoPicker } from "./DogPhotoPicker";

export function EditDogPhotoDialog({
  dog,
  avatarClassName = "size-9 md:size-8",
}: {
  dog: Dog;
  // Size of the avatar that opens the dialog.
  avatarClassName?: string;
}) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [photo, setPhoto] = useState<DogPhoto | null>(null);
  const [photoError, setPhotoError] = useState(false);
  const close = () => {
    setIsOpen(false);
    setPhoto(null);
  };
  const save = useUpdateDogPhoto(dog.id, close);
  const remove = useRemoveDogPhoto(dog.id, close);
  const isPending = save.isPending || remove.isPending;
  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (isPending) return;
        setIsOpen(open);
        setPhoto(null);
        setPhotoError(false);
        save.reset();
        remove.reset();
      }}
    >
      <Button
        variant="ghost"
        isIconOnly
        aria-label={t(($) => $.dogs.editPhotoFor, { name: dog.name })}
        className={`shrink-0 rounded-full p-0 ${avatarClassName}`}
      >
        <DogAvatar dog={dog} className={avatarClassName} />
      </Button>
      <Modal.Backdrop
        isDismissable={!isPending}
        isKeyboardDismissDisabled={isPending}
      >
        <Modal.Container size="sm" scroll="outside">
          <Modal.Dialog>
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>
                {t(($) => $.dogs.editPhotoFor, { name: dog.name })}
              </Modal.Heading>
            </Modal.Header>
            <Form
              onSubmit={(event) => {
                event.preventDefault();
                if (photo && !photoError && !isPending) {
                  remove.reset();
                  save.mutate(photo);
                }
              }}
            >
              <Modal.Body className="flex flex-col gap-5">
                {!photo ? (
                  <div className="self-center">
                    <DogAvatar dog={dog} className="size-32" />
                  </div>
                ) : null}
                <DogPhotoPicker
                  value={photo}
                  onChange={setPhoto}
                  onErrorChange={setPhotoError}
                  isDisabled={isPending}
                />
                {save.isError || remove.isError ? (
                  <p role="alert" className="text-sm text-danger">
                    {t(($) => $.dogs.photoSaveError)}
                  </p>
                ) : null}
                {dog.avatarVersion ? (
                  <Button
                    variant="danger-soft"
                    isDisabled={isPending}
                    onPress={() => {
                      save.reset();
                      remove.mutate();
                    }}
                  >
                    {t(($) => $.dogs.removePhoto)}
                  </Button>
                ) : null}
              </Modal.Body>
              <Modal.Footer className="flex-wrap">
                <Button
                  variant="secondary"
                  className="flex-auto sm:flex-none"
                  isDisabled={isPending}
                  onPress={() => {
                    setIsOpen(false);
                    setPhoto(null);
                  }}
                >
                  {t(($) => $.dogs.cancel)}
                </Button>
                <Button
                  type="submit"
                  className="flex-auto sm:flex-none"
                  isPending={isPending}
                  isDisabled={!photo || photoError || isPending}
                >
                  {t(($) => $.dogs.savePhoto)}
                </Button>
              </Modal.Footer>
            </Form>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
