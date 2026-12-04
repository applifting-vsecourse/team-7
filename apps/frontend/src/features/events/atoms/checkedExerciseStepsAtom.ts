import { atomWithStorage, createJSONStorage } from "jotai/utils";

const storage = createJSONStorage<Record<string, string[]>>(() => localStorage);

/** Local to this device; each user's scheduled exercise has its own checklist. */
export const checkedExerciseStepsAtom = atomWithStorage<
  Record<string, string[]>
>(
  "trainloop:exercise-steps",
  {},
  {
    ...storage,
    getItem: (key, initialValue) => {
      const value = storage.getItem(key, initialValue);
      if (!value || typeof value !== "object" || Array.isArray(value)) {
        return initialValue;
      }
      return Object.fromEntries(
        Object.entries(value).filter(
          ([, ids]) =>
            Array.isArray(ids) && ids.every((id) => typeof id === "string"),
        ),
      );
    },
  },
  { getOnInit: true },
);
