import { useMutation, useQueryClient } from "@tanstack/react-query";

import { dogProfileKey } from "@/entities/dog/api/dogProfileQueryOptions";
import { dogsQueryOptions } from "@/entities/dog/api/dogsQueryOptions";

import { useSession } from "@/features/auth/hooks/useSession";
import {
  removeDogPhoto,
  updateDogPhoto,
} from "@/features/dogs/api/dogMutations";
import type { DogPhoto } from "@/features/dogs/api/dogPhotos";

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
