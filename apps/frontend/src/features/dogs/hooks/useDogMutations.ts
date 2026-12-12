import {
  archiveDog,
  deleteDog,
  updateDog,
  type AddDogInput,
} from "@/features/dogs/api/dogMutations";

import { useDogProfileMutation } from "./useDogProfileMutation";

export function useUpdateDog(dogId: string) {
  return useDogProfileMutation((values: AddDogInput) =>
    updateDog(dogId, values),
  );
}

export function useArchiveDog(dogId: string) {
  return useDogProfileMutation(() => archiveDog(dogId), {
    changesArchive: true,
  });
}

export function useDeleteDog(dogId: string) {
  return useDogProfileMutation(() => deleteDog(dogId), {
    changesArchive: true,
  });
}
