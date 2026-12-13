import { useEffect, useRef } from "react";
import { toast } from "@heroui/react";
import { useQueryClient } from "@tanstack/react-query";
import { useAtom, useSetAtom } from "jotai";
import { useTranslation } from "react-i18next";

import { selectedDogIdsAtom } from "@/entities/dog/atoms/selectedDogIdsAtom";
import {
  applySubscription,
  type Subscription,
} from "@/entities/subscription/api/subscriptionQueryOptions";
import { plusOfferAtom } from "@/entities/subscription/atoms/plusOfferAtom";
import { useSubscription } from "@/entities/subscription/hooks/useSubscription";

import { useSession } from "@/features/auth/hooks/useSession";
import { useReconcileSubscriptionGoals } from "@/features/subscription/hooks/useSubscriptionMutations";

import { ActiveDogDialog } from "./ActiveDogDialog";
import { PlusOfferDialog } from "./PlusOfferDialog";

const restrictedKeys = new Set([
  "dogs",
  "archivedDogs",
  "dogProfiles",
  "disciplines",
  "onboarding",
  "events",
  "planningExercises",
  "sessionVideos",
  "videoPlayback",
]);

export function SubscriptionDialogs() {
  const { t } = useTranslation();
  const { user } = useSession();
  const query = useSubscription();
  const client = useQueryClient();
  const [offer, setOffer] = useAtom(plusOfferAtom);
  const selectDogs = useSetAtom(selectedDogIdsAtom);
  const previous = useRef<{
    isPlus: boolean;
    activeDogId: string | null;
  } | null>(null);
  const access = query.data;
  useEffect(() => {
    if (!access || !user) return;
    const last = previous.current;
    // Only when access narrows: Plus ended, or the active dog changed away
    // from a dog that was already active. Gaining an active dog (the first
    // dog, or a choice) unlocks data, so there is nothing to remove.
    if (
      last &&
      !access.isPlus &&
      (last.isPlus ||
        (last.activeDogId !== null && last.activeDogId !== access.activeDogId))
    ) {
      // Remove the previous entitlement's data before any refetch can fail.
      selectDogs(null);
      void client.resetQueries({
        predicate: (query) => restrictedKeys.has(String(query.queryKey[0])),
      });
    }
    previous.current = {
      isPlus: access.isPlus,
      activeDogId: access.activeDogId,
    };
  }, [access, client, user, selectDogs]);
  const { mutate: reconcileGoals } = useReconcileSubscriptionGoals();
  const needsReconciliation = Boolean(
    access?.activeDogId &&
    access.goalLimit !== null &&
    access.goals > access.goalLimit,
  );
  const userId = user?.id;
  const { dataUpdatedAt } = query;
  useEffect(() => {
    if (userId && needsReconciliation && dataUpdatedAt) reconcileGoals(userId);
  }, [userId, needsReconciliation, dataUpdatedAt, reconcileGoals]);
  // Free over the goal limit: the backend just paused every goal in progress.
  // Say so once and refetch the plans that still show them in progress.
  const pausedGoals = access?.pausedGoals ?? 0;
  useEffect(() => {
    if (!pausedGoals || !access?.goalLimit) return;
    toast.info(
      t(($) => $.subscription.goalsPaused, { limit: access.goalLimit }),
    );
    void client.invalidateQueries({
      predicate: (query) => restrictedKeys.has(String(query.queryKey[0])),
    });
  }, [pausedGoals, access?.goalLimit, client, t]);
  if (!user || !access) return null;
  const saved = (data: Subscription) =>
    applySubscription(client, user.id, data);
  return (
    <>
      {offer && (
        <PlusOfferDialog
          key={offer.reason}
          offer={offer}
          subscription={access}
          onClose={() => setOffer(null)}
          onSaved={saved}
        />
      )}
      {access.needsDogChoice && !offer && (
        <ActiveDogDialog
          onUpgrade={() => setOffer({ reason: "renew" })}
          onSaved={saved}
        />
      )}
    </>
  );
}
