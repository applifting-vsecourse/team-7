import { Modal } from "@heroui/react";
import { useQuery } from "@tanstack/react-query";

import { dogProfileQueryOptions } from "@/entities/dog/api/dogProfileQueryOptions";

import { useSession } from "@/features/auth/hooks/useSession";
import { DogQueryFeedback } from "@/features/dogs/components/DogQueryFeedback";

import { AssignDisciplineDialog } from "./AssignDisciplineDialog";

/** "Add to a dog", the rest: the dog's assign dialog on choosing goals. */
export function AssignToDog({
  dogId,
  disciplineId,
  onClose,
}: {
  dogId: string;
  disciplineId: string;
  onClose: () => void;
}) {
  const { user } = useSession();
  const profile = useQuery(dogProfileQueryOptions(user?.id, dogId));
  if (!profile.data) {
    return profile.isError ? (
      <Modal.Backdrop isOpen onOpenChange={(open) => !open && onClose()}>
        <Modal.Container scroll="outside">
          <Modal.Dialog>
            <Modal.CloseTrigger />
            <Modal.Body>
              <DogQueryFeedback query={profile} dogId={dogId} />
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    ) : null;
  }
  return (
    <AssignDisciplineDialog
      dog={profile.data}
      disciplineId={disciplineId}
      onClose={onClose}
    />
  );
}
