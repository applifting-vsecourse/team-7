import type { ReactNode } from "react";
import {
  QueryClient,
  QueryClientProvider,
  type QueryKey,
} from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { Provider, useAtomValue } from "jotai";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";

import { disciplinesKey } from "@/entities/discipline/api/disciplinesQueryOptions";
import { dogProfileKey } from "@/entities/dog/api/dogProfileQueryOptions";
import {
  archivedDogsQueryOptions,
  dogsQueryOptions,
} from "@/entities/dog/api/dogsQueryOptions";
import {
  eventsKey,
  planningExercisesKey,
} from "@/entities/event/api/eventsQueryOptions";
import { onboardingKey } from "@/entities/onboarding/api/onboardingQueryOptions";
import {
  dogChoicesQueryOptions,
  subscriptionQueryOptions,
} from "@/entities/subscription/api/subscriptionQueryOptions";
import { plusOfferAtom } from "@/entities/subscription/atoms/plusOfferAtom";
import { saveDisciplineSelection } from "@/lib/api/dogSelection";
import { endpoint } from "@/test/endpoint";
import { server } from "@/test/msw";

import { addDog } from "@/features/dogs/api/dogMutations";

import { useAssignExercise, useRemoveGoal } from "./useDogDisciplineMutations";
import { useArchiveDog, useUpdateDog } from "./useDogMutations";
import { useRemoveDogPhoto } from "./useDogPhotoMutations";
import { useDogProfileMutation } from "./useDogProfileMutation";
import { useRemoveExercise } from "./useRemoveExercise";
import { useRestoreDog } from "./useRestoreDog";
import {
  useUpdateExerciseStatus,
  useUpdateGoalStatus,
} from "./useStatusMutation";

vi.mock("@/features/auth/hooks/useSession", () => ({
  useSession: () => ({ user: { id: "owner" } }),
}));

const selectionPath = endpoint("dogs/dog-1/disciplines/d1/selection");
const selection = {
  dogId: "dog-1",
  disciplineId: "d1",
  goals: [{ goalId: "g1", exerciseIds: ["e1"] }],
};
const limit = {
  code: "goalLimit",
  message: "This action requires Plus or an active dog selection",
};

function setup<T>(action: () => Promise<T>) {
  return render(() => ({
    save: useDogProfileMutation(action, []),
    offer: useAtomValue(plusOfferAtom),
  }));
}

function render<R>(hook: () => R) {
  const client = new QueryClient();
  const { result } = renderHook(hook, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <Provider>
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      </Provider>
    ),
  });
  return { result, client };
}

const cached: Record<string, QueryKey> = {
  subscription: subscriptionQueryOptions("owner").queryKey,
  dogChoices: dogChoicesQueryOptions("owner").queryKey,
  dog: [...dogProfileKey("owner"), "dog-1"],
  otherDog: [...dogProfileKey("owner"), "dog-2"],
  dogs: dogsQueryOptions("owner").queryKey,
  archive: archivedDogsQueryOptions("owner").queryKey,
  onboarding: onboardingKey("owner"),
  events: [...eventsKey("owner"), { from: "a", to: "b" }],
  planning: planningExercisesKey("owner", "dog-1"),
  otherDogPlanning: planningExercisesKey("owner", "dog-2"),
  library: disciplinesKey("owner"),
};

/** Which cached queries a write marked stale. */
async function invalidatedBy(
  hook: () => { mutateAsync: (input: never) => Promise<unknown> },
  input: unknown,
) {
  const { result, client } = render(hook);
  for (const key of Object.values(cached)) client.setQueryData(key, {});
  await act(() => result.current.mutateAsync(input as never));
  return Object.entries(cached)
    .filter(([, key]) => client.getQueryState(key)?.isInvalidated)
    .map(([name]) => name);
}

describe("useDogProfileMutation", () => {
  it("retries a limited save inside the caller's promise once Plus starts", async () => {
    const savedSelection = vi.fn();
    let hasPlus = false;
    server.use(
      http.put(selectionPath, async ({ request }) => {
        if (!hasPlus) return HttpResponse.json(limit, { status: 403 });
        savedSelection(await request.json());
        return HttpResponse.json({
          goals: [
            {
              goalId: "g1",
              status: "in_progress",
              exercises: [{ exerciseId: "e1", status: "in_progress" }],
            },
          ],
        });
      }),
    );
    const { result } = setup(() => saveDisciplineSelection(selection));
    let saved: Promise<unknown> | undefined;
    act(() => {
      saved = result.current.save.mutateAsync();
    });
    await waitFor(() => expect(result.current.offer?.reason).toBe("goals"));
    hasPlus = true;
    act(() => result.current.offer?.onSuccess?.());
    await expect(saved).resolves.toBeUndefined();
    expect(savedSelection).toHaveBeenCalledExactlyOnceWith({
      goals: selection.goals,
    });
  });

  it("rejects the caller's promise when the offer is dismissed", async () => {
    const saveSelection = vi.fn();
    server.use(
      http.put(selectionPath, () => {
        saveSelection();
        return HttpResponse.json(limit, { status: 403 });
      }),
    );
    const { result } = setup(() => saveDisciplineSelection(selection));
    let saved: Promise<unknown> | undefined;
    act(() => {
      saved = result.current.save.mutateAsync();
    });
    await waitFor(() => expect(result.current.offer).not.toBeNull());
    const rejection = expect(saved).rejects.toMatchObject({
      message: limit.message,
      subscriptionCode: limit.code,
    });
    act(() => result.current.offer?.onDismiss?.());
    await rejection;
    expect(saveSelection).toHaveBeenCalledOnce();
  });

  it("rejects a malformed dog creation response and leaves mutation data empty", async () => {
    server.use(
      http.post(endpoint("dogs"), () =>
        HttpResponse.json({ id: 1 }, { status: 201 }),
      ),
    );
    const { result, client } = setup(() =>
      addDog({ name: "Rex", breed: "", birthDate: "", photo: null }),
    );
    await act(async () => {
      await expect(result.current.save.mutateAsync()).rejects.toBeInstanceOf(
        ZodError,
      );
    });
    expect(client.getMutationCache().getAll()[0]?.state.data).toBeUndefined();
  });

  it("renaming a dog refreshes only the views that show its details", async () => {
    server.use(
      http.patch(endpoint("dogs/dog-1"), () => new HttpResponse(null)),
    );
    await expect(
      invalidatedBy(() => useUpdateDog("dog-1"), {
        name: "Rex",
        breed: "",
        birthDate: "",
        photo: null,
      }),
    ).resolves.toEqual(["dogChoices", "dog", "dogs", "events", "library"]);
  });

  it("assigning an exercise refreshes this dog's plan and the tour", async () => {
    server.use(
      http.post(
        endpoint("dogs/dog-1/disciplines/d1/goals/g1/exercises"),
        () => new HttpResponse(null, { status: 201 }),
      ),
    );
    await expect(
      invalidatedBy(() => useAssignExercise("dog-1", "d1"), {
        goalId: "g1",
        exerciseId: "e1",
      }),
    ).resolves.toEqual(["dog", "onboarding", "planning", "library"]);
  });

  it("removing a goal also refreshes the goal limit and dropped sessions", async () => {
    server.use(
      http.delete(
        endpoint("dogs/dog-1/disciplines/d1/goals/g1"),
        () => new HttpResponse(null, { status: 204 }),
      ),
    );
    await expect(
      invalidatedBy(() => useRemoveGoal("dog-1", "d1"), { goalId: "g1" }),
    ).resolves.toEqual([
      "subscription",
      "dogChoices",
      "dog",
      "onboarding",
      "events",
      "planning",
      "library",
    ]);
  });

  it("archiving a dog refreshes every list it appears in", async () => {
    server.use(
      http.post(
        endpoint("dogs/dog-1/archive"),
        () => new HttpResponse(null, { status: 201 }),
      ),
    );
    await expect(
      invalidatedBy(() => useArchiveDog("dog-1"), undefined),
    ).resolves.toEqual(Object.keys(cached));
  });

  it("restoring a dog refreshes every list it appears in", async () => {
    server.use(
      http.post(
        endpoint("dogs/dog-1/restore"),
        () => new HttpResponse(null, { status: 201 }),
      ),
    );
    await expect(
      invalidatedBy(() => useRestoreDog(), { id: "dog-1", name: "Rex" }),
    ).resolves.toEqual(Object.keys(cached));
  });

  it("removing a photo refreshes the views that show this dog's avatar", async () => {
    server.use(
      http.delete(endpoint("dogs/dog-1/avatar"), () =>
        HttpResponse.json({ id: "dog-1", name: "Rex" }),
      ),
    );
    await expect(
      invalidatedBy(() => useRemoveDogPhoto("dog-1", () => {}), undefined),
    ).resolves.toEqual(["dogChoices", "dog", "dogs", "events"]);
  });

  it("removing an exercise refreshes this dog's plan and dropped sessions", async () => {
    server.use(
      http.delete(
        endpoint("dogs/dog-1/disciplines/d1/goals/g1/exercises/e1"),
        () => new HttpResponse(null, { status: 204 }),
      ),
    );
    await expect(
      invalidatedBy(() => useRemoveExercise("dog-1", "d1", () => {}), {
        goalId: "g1",
        exerciseId: "e1",
      }),
    ).resolves.toEqual(["dog", "onboarding", "events", "planning", "library"]);
  });

  it("a goal status refreshes the goal limit, sessions and library", async () => {
    server.use(
      http.patch(
        endpoint("dogs/dog-1/disciplines/d1/goals/g1"),
        () => new HttpResponse(null, { status: 204 }),
      ),
    );
    await expect(
      invalidatedBy(() => useUpdateGoalStatus("dog-1"), {
        kind: "goal",
        disciplineId: "d1",
        goalId: "g1",
        name: "Sit",
        status: "paused",
      }),
    ).resolves.toEqual([
      "subscription",
      "dogChoices",
      "dog",
      "events",
      "planning",
      "library",
    ]);
  });

  it("an exercise status refreshes only this dog and its sessions", async () => {
    server.use(
      http.patch(
        endpoint("dogs/dog-1/disciplines/d1/goals/g1/exercises/e1"),
        () => new HttpResponse(null, { status: 204 }),
      ),
    );
    await expect(
      invalidatedBy(() => useUpdateExerciseStatus("dog-1"), {
        kind: "exercise",
        disciplineId: "d1",
        goalId: "g1",
        exerciseId: "e1",
        name: "Sit",
        status: "paused",
      }),
    ).resolves.toEqual(["dog", "events", "planning"]);
  });
});
