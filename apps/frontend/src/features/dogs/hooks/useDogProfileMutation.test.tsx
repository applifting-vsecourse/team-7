import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { Provider, useAtomValue } from "jotai";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";

import { plusOfferAtom } from "@/entities/subscription/atoms/plusOfferAtom";
import { saveDisciplineSelection } from "@/lib/api/dogSelection";
import { endpoint } from "@/test/endpoint";
import { server } from "@/test/msw";

import { addDog } from "@/features/dogs/api/dogMutations";

import { useDogProfileMutation } from "./useDogProfileMutation";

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
  const client = new QueryClient();
  const { result } = renderHook(
    () => ({
      save: useDogProfileMutation(action),
      offer: useAtomValue(plusOfferAtom),
    }),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <Provider>
          <QueryClientProvider client={client}>{children}</QueryClientProvider>
        </Provider>
      ),
    },
  );
  return { result, client };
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
});
