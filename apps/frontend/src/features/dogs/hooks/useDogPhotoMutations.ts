import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useSession } from "@/features/auth/hooks/useSession";
import {
  removeDogPhoto,
  updateDogPhoto,
} from "@/features/dogs/api/dogMutations";
import type { DogPhoto } from "@/features/dogs/api/dogPhotos";

import { invalidateDogQueries } from "./useDogProfileMutation";

function useRefreshDogs() {
  const { user } = useSession();
  const client = useQueryClient();
  // The calendar shows the dog's avatar too.
  return () =>
    invalidateDogQueries(client, user?.id, ["dog", "dogs", "events"]);
}

export function useUpdateDogPhoto(dogId: string, onSaved: () => void) {
  const refresh = useRefreshDogs();
  return useMutation({
    mutationFn: (photo: DogPhoto) => updateDogPhoto(dogId, photo),
    onSuccess: async () => {
      await refresh();
      onSaved();
    },
  });
}

export function useRemoveDogPhoto(dogId: string, onSaved: () => void) {
  const refresh = useRefreshDogs();
  return useMutation({
    mutationFn: () => removeDogPhoto(dogId),
    onSuccess: async () => {
      await refresh();
      onSaved();
    },
  });
}
