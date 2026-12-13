import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { addDays } from "date-fns";
import { createStore, Provider } from "jotai";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { ZodError, type z } from "zod";

import { selectedDogIdsAtom } from "@/entities/dog/atoms/selectedDogIdsAtom";
import {
  eventsQueryOptions,
  type eventSchema,
} from "@/entities/event/api/eventsQueryOptions";
import { endpoint } from "@/test/endpoint";
import { server } from "@/test/msw";

import { useCalendarEvents } from "./useCalendarEvents";

vi.mock("@/features/auth/hooks/useSession", () => ({
  useSession: () => ({ user: { id: "owner" } }),
}));

const start = new Date("2026-11-02T00:00:00Z");
const week = (offset: number) => addDays(start, offset * 7);
const range = (offset: number) => ({
  from: week(offset).toISOString(),
  to: week(offset + 1).toISOString(),
});

describe("useCalendarEvents", () => {
  it("doesn't refetch a fresh neighbour when stepping through periods", async () => {
    const requestedRange = vi.fn();
    server.use(
      http.get(endpoint("events"), ({ request }) => {
        const { searchParams } = new URL(request.url);
        requestedRange({
          from: searchParams.get("from"),
          to: searchParams.get("to"),
        });
        return HttpResponse.json([]);
      }),
    );
    const client = new QueryClient();
    const store = createStore();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <Provider store={store}>
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      </Provider>
    );
    const { rerender } = renderHook(
      ({ offset }) =>
        useCalendarEvents(week(offset), week(offset + 1), [
          [week(offset - 1), week(offset)],
          [week(offset + 1), week(offset + 2)],
        ]),
      { wrapper, initialProps: { offset: 0 } },
    );
    await waitFor(() => {
      for (const offset of [-1, 0, 1]) {
        expect(
          client.getQueryData(
            eventsQueryOptions("owner", range(offset)).queryKey,
          ),
        ).toEqual([]);
      }
    });
    expect(requestedRange.mock.calls.flat()).toEqual(
      expect.arrayContaining([range(-1), range(0), range(1)]),
    );
    expect(requestedRange).toHaveBeenCalledTimes(3);
    requestedRange.mockClear();

    rerender({ offset: 1 });

    // Only the new next week and the shown one (revalidated on arrival).
    await waitFor(() => {
      expect(
        client.getQueryData(eventsQueryOptions("owner", range(2)).queryKey),
      ).toEqual([]);
      expect(
        client.getQueryState(eventsQueryOptions("owner", range(1)).queryKey)
          ?.fetchStatus,
      ).toBe("idle");
    });
    expect(requestedRange.mock.calls.flat()).toEqual(
      expect.arrayContaining([range(1), range(2)]),
    );
    expect(requestedRange).toHaveBeenCalledTimes(2);
  });

  it("maps a lesson with a trainer and filters it by the selected dogs", async () => {
    const lesson: z.input<typeof eventSchema> = {
      id: "lesson",
      kind: "lesson",
      dogId: "dog-a",
      startsAt: "2026-11-03T16:00:00Z",
      durationMinutes: 60,
      rating: null,
      note: null,
      completedAt: null,
      paused: false,
      hasVideo: false,
      dog: { id: "dog-a", name: "Mája", avatarVersion: null },
      exercise: null,
    };
    server.use(
      http.get(endpoint("events"), () =>
        HttpResponse.json([lesson, { ...lesson, id: "other", dogId: "dog-b" }]),
      ),
    );
    const client = new QueryClient();
    const store = createStore();
    store.set(selectedDogIdsAtom, ["dog-a"]);
    const wrapper = ({ children }: { children: ReactNode }) => (
      <Provider store={store}>
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      </Provider>
    );
    const { result } = renderHook(() => useCalendarEvents(week(0), week(1)), {
      wrapper,
    });
    await waitFor(() =>
      expect(result.current.eventsOf(new Date(lesson.startsAt))).toEqual([
        expect.objectContaining({
          id: "lesson",
          kind: "lesson",
          dogName: "Mája",
          discipline: undefined,
          exercise: undefined,
        }),
      ]),
    );
  });

  it("reports an invalid response and leaves the calendar cache empty", async () => {
    server.use(
      http.get(endpoint("events"), () =>
        HttpResponse.json([{ id: "incomplete" }]),
      ),
    );
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const { result } = renderHook(() => useCalendarEvents(week(0), week(1)), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
    await waitFor(() =>
      expect(result.current.query.error).toBeInstanceOf(ZodError),
    );
    expect(
      client.getQueryData(eventsQueryOptions("owner", range(0)).queryKey),
    ).toBeUndefined();
  });
});
