import { useId } from "react";
import { Plus } from "@gravity-ui/icons";
import { Button } from "@heroui/react";
import { useSetAtom } from "jotai";
import { useTranslation } from "react-i18next";

import { addDogDialogOpenAtom } from "@/entities/dog/atoms/addDogDialogOpenAtom";
import {
  useDogLimit,
  usePlusOffer,
} from "@/entities/subscription/hooks/useSubscription";

import { useSession } from "@/features/auth/hooks/useSession";

/** Sidebar trigger; the dialog itself is rendered once by the layout. */
export function AddDogButton() {
  const { t } = useTranslation();
  const { user } = useSession();
  const setIsOpen = useSetAtom(addDogDialogOpenAtom);
  const offer = usePlusOffer();
  const { limit, needsPlus, plusFull } = useDogLimit();
  const noteId = useId();

  return (
    <div className="flex flex-col gap-2">
      <Button
        variant="secondary"
        isDisabled={!user || plusFull}
        className="h-9 w-full gap-2 rounded-3xl"
        data-tour="add-dog"
        aria-describedby={plusFull ? noteId : undefined}
        // The limit is checked when the dialog opens, not while it is open:
        // adding the first dog must not turn into a Plus offer.
        onPress={() =>
          needsPlus
            ? offer({ reason: "dogs", onSuccess: () => setIsOpen(true) })
            : setIsOpen(true)
        }
      >
        <Plus className="size-4" aria-hidden="true" />
        {t(($) => $.navigation.addDog)}
      </Button>
      {plusFull && (
        <p id={noteId} className="text-xs text-muted">
          {t(($) => $.limits.plusDogLimit, { limit })}
        </p>
      )}
    </div>
  );
}
