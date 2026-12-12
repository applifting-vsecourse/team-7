import { useQuery } from "@tanstack/react-query";
import { useSetAtom } from "jotai";

import { subscriptionQueryOptions } from "@/entities/subscription/api/subscriptionQueryOptions";
import { plusOfferAtom } from "@/entities/subscription/atoms/plusOfferAtom";

import { useSession } from "@/features/auth/hooks/useSession";
export function useSubscription() {
  const { user } = useSession();
  return useQuery(subscriptionQueryOptions(user?.id));
}
export function usePlusOffer() {
  return useSetAtom(plusOfferAtom);
}
/** Whether another active dog fits the plan: Free gets the Plus offer, Plus is simply full. */
export function useDogLimit() {
  const { data } = useSubscription();
  const full = !!data && data.dogs >= data.dogLimit;
  return {
    limit: data?.dogLimit,
    needsPlus: full && !data.isPlus,
    plusFull: full && data.isPlus,
  };
}
