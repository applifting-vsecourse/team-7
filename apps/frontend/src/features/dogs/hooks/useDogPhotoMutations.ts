import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useSession } from "@/features/auth/hooks/useSession";
import {
  removeDogPhoto,
  updateDogPhoto,
} from "@/features/dogs/api/dogMutations";
import type { DogPhoto } from "@/features/dogs/api/dogPhotos";

import { invalidateDogQueries } from "./useDogProfileMutation";

function useRefreshDogs(dogId: string) {
  const { user } = useSession();
  const client = useQueryClient();
  return () => {
    // The calendar shows the avatar too; it refreshes in the background.
    void invalidateDogQueries(client, user?.id, ["events"]);
    return invalidateDogQueries(
      client,
      user?.id,
      ["dog", "dogs", "dogChoices"],
      dogId,
    );
  };
}

export function useUpdateDogPhoto(dogId: string, onSaved: () => void) {
  const refresh = useRefreshDogs(dogId);
  return useMutation({
    mutationFn: (photo: DogPhoto) => updateDogPhoto(dogId, photo),
    onSuccess: async () => {
      await refresh();
      onSaved();
    },
  });
}

export function useRemoveDogPhoto(dogId: string, onSaved: () => void) {
  const refresh = useRefreshDogs(dogId);
  return useMutation({
    mutationFn: () => removeDogPhoto(dogId),
    onSuccess: async () => {
      await refresh();
      onSaved();
    },
  });
}
