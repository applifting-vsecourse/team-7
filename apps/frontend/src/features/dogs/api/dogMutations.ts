import { dogSchema } from "@/entities/dog/api/dogsQueryOptions";
import { api } from "@/lib/api-client";

import { photoFormData, type DogPhoto } from "./dogPhotos";

type DogDetails = { name: string; breed: string; birthDate: string };
export type AddDogInput = DogDetails & { photo: DogPhoto | null };

const dogPath = (dogId: string) => `dogs/${encodeURIComponent(dogId)}`;

export async function addDog({ name, breed, birthDate, photo }: AddDogInput) {
  // Leave empty optional fields out of new records.
  const fields = {
    name: name.trim(),
    ...(breed.trim() && { breed: breed.trim() }),
    ...(birthDate && { birthDate }),
  };
  if (!photo) {
    return dogSchema.parse(await api.post("dogs", { json: fields }).json());
  }
  const body = await photoFormData(photo);
  for (const [key, value] of Object.entries(fields)) body.set(key, value);
  return dogSchema.parse(await api.post("dogs", { body }).json());
}

export async function updateDog(
  dogId: string,
  { name, breed, birthDate }: DogDetails,
) {
  await api.patch(dogPath(dogId), {
    json: { name, breed, birthDate: birthDate || null },
  });
}

export async function archiveDog(dogId: string) {
  await api.post(`${dogPath(dogId)}/archive`);
}

export async function deleteDog(dogId: string) {
  await api.delete(dogPath(dogId));
}

export async function restoreDog(dogId: string) {
  await api.post(`${dogPath(dogId)}/restore`);
}

export async function updateDogPhoto(dogId: string, photo: DogPhoto) {
  return dogSchema.parse(
    await api
      .put(`${dogPath(dogId)}/avatar`, { body: await photoFormData(photo) })
      .json(),
  );
}

export async function removeDogPhoto(dogId: string) {
  return dogSchema.parse(await api.delete(`${dogPath(dogId)}/avatar`).json());
}
