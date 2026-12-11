import type { DogPhoto } from "../api/dogPhotos";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useSession } from "@/features/auth/hooks/useSession";

import { removeDogPhoto, updateDogPhoto } from "../api/dogMutations";
import { dogProfileKey } from "../api/dogProfileQueryOptions";
import { dogsQueryOptions } from "../api/dogsQueryOptions";

function useRefreshDogs() {
  const { user } = useSession();
  const client = useQueryClient();
  return async () => {
    await client.invalidateQueries({
      queryKey: dogsQueryOptions(user?.id).queryKey,
    });
    await client.invalidateQueries({ queryKey: dogProfileKey(user?.id) });
  };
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
