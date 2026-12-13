import {
  archiveDog,
  deleteDog,
  updateDog,
  type AddDogInput,
} from "@/features/dogs/api/dogMutations";

import {
  DOG_DETAILS,
  DOG_LIFECYCLE,
  useDogProfileMutation,
} from "./useDogProfileMutation";

export function useUpdateDog(dogId: string) {
  return useDogProfileMutation(
    (values: AddDogInput) => updateDog(dogId, values),
    DOG_DETAILS,
    dogId,
  );
}

export function useArchiveDog(dogId: string) {
  return useDogProfileMutation(() => archiveDog(dogId), DOG_LIFECYCLE, dogId);
}

export function useDeleteDog(dogId: string) {
  return useDogProfileMutation(() => deleteDog(dogId), DOG_LIFECYCLE, dogId);
}
