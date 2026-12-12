import { useId } from "react";
import { Button, type ButtonProps, toast } from "@heroui/react";
import { useTranslation } from "react-i18next";

import type { Dog } from "@/entities/dog/api/dogsQueryOptions";
import { subscriptionError } from "@/entities/subscription/hooks/subscriptionError";
import {
  useDogLimit,
  usePlusOffer,
  useSubscription,
} from "@/entities/subscription/hooks/useSubscription";
import { cn } from "@/lib/utils";

import { useRestoreDog } from "@/features/dogs/hooks/useRestoreDog";

export function RestoreDogButton({
  dog,
  variant,
  className,
}: {
  dog: Pick<Dog, "id" | "name">;
  variant?: ButtonProps["variant"];
  className?: string;
}) {
  const { t } = useTranslation();
  const { limit, needsPlus, plusFull } = useDogLimit();
  const isPlus = useSubscription().data?.isPlus;
  const offer = usePlusOffer();
  const restore = useRestoreDog();
  const noteId = useId();
  const restoreWithFeedback = () => {
    void restore.mutateAsync(dog).catch((error: unknown) => {
      // The cached count can be stale; the server's dogLimit gets the same
      // answer as a full account does up front.
      if (subscriptionError(error) !== "dogLimit") {
        toast.danger(t(($) => $.dogArchive.restoreError));
      } else if (isPlus) {
        toast.danger(t(($) => $.limits.plusDogLimit, { limit }));
      } else offer({ reason: "dogs", onSuccess: restoreWithFeedback });
    });
  };
  const button = (
    <Button
      variant={variant}
      className={plusFull ? "w-full" : className}
      isPending={restore.isPending}
      isDisabled={plusFull}
      aria-describedby={plusFull ? noteId : undefined}
      onPress={() =>
        needsPlus
          ? offer({ reason: "dogs", onSuccess: restoreWithFeedback })
          : restoreWithFeedback()
      }
    >
      {t(($) => $.dogArchive.restore)}
    </Button>
  );
  if (!plusFull) return button;
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      {button}
      <p id={noteId} className="text-xs text-muted">
        {t(($) => $.limits.plusDogLimit, { limit })}
      </p>
    </div>
  );
}
