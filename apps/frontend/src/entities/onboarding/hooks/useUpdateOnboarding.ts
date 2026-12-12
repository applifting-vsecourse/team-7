import { useMutation, useQueryClient } from "@tanstack/react-query";

import {
  type Onboarding,
  type OnboardingPatch,
  onboardingKey,
  updateOnboarding,
} from "@/entities/onboarding/api/onboardingQueryOptions";

export const onboardingUpdateKey = (userId?: string) => [
  ...onboardingKey(userId),
  "update",
];

export function useUpdateOnboarding(userId?: string) {
  const client = useQueryClient();
  const key = onboardingKey(userId);
  const mutationKey = onboardingUpdateKey(userId);
  const save = (patch: OnboardingPatch) =>
    client.setQueryData<Onboarding>(key, (old) => old && { ...old, ...patch });
  return useMutation({
    mutationKey,
    mutationFn: updateOnboarding,
    // The tour moves at once; a failed save is corrected by the refetch.
    onMutate: async (patch) => {
      await client.cancelQueries({ queryKey: key });
      save(patch);
    },
    // A refetch started before the save (e.g. after adding a dog) may have
    // brought back the old step meanwhile.
    onSuccess: (_, patch) => save(patch),
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });
}
