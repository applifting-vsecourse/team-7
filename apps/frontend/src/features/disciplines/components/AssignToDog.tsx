import { Modal } from "@heroui/react";
import { useQuery } from "@tanstack/react-query";

import { useSession } from "@/features/auth/hooks/useSession";
import { dogProfileQueryOptions } from "@/features/dogs/api/dogProfileQueryOptions";
import { AssignDisciplineDialog } from "@/features/dogs/components/AssignDisciplineDialog";
import { QueryFeedback } from "@/features/dogs/components/QueryFeedback";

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
              <QueryFeedback query={profile} dogId={dogId} />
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
