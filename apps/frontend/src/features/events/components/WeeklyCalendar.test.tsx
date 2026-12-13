import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type * as Router from "@tanstack/react-router";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { createStore, Provider } from "jotai";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { endpoint } from "@/test/endpoint";
import { createScheduledExercise } from "@/test/fixtures/events";
import { server } from "@/test/msw";

import { scheduledEventDragType } from "@/features/events/lib/calendarDrag";

import { WeeklyCalendar } from "./WeeklyCalendar";

vi.mock("@/features/auth/hooks/useSession", () => ({
  useSession: () => ({ user: { id: "owner" } }),
}));
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof Router>()),
  useRouter: () => ({ subscribe: () => () => {} }),
}));

const training = createScheduledExercise({
  startsAt: new Date(2026, 10, 3, 8).toISOString(),
});
const moveTraining = vi.fn<(body: unknown) => void>();

const dragged = JSON.stringify({
  id: training.id,
  startsAt: training.startsAt,
  durationMinutes: training.durationMinutes,
});
const dataTransfer = {
  types: [scheduledEventDragType],
  items: [{ kind: "string", type: scheduledEventDragType }],
  files: [],
  dropEffect: "none",
  effectAllowed: "all",
  getData: () => dragged,
};

const dropOn = (day: HTMLElement) => {
  fireEvent.dragEnter(day, { dataTransfer, clientX: 1, clientY: 1 });
  fireEvent.dragOver(day, { dataTransfer, clientX: 1, clientY: 1 });
  fireEvent.drop(day, { dataTransfer, clientX: 1, clientY: 1 });
};

describe("WeeklyCalendar", () => {
  beforeEach(() => {
    moveTraining.mockClear();
    let startsAt = training.startsAt;
    server.use(
      http.get(endpoint("events"), ({ request }) => {
        const { searchParams } = new URL(request.url);
        const from = searchParams.get("from") ?? "";
        const to = searchParams.get("to") ?? "";
        return HttpResponse.json(
          startsAt >= from && startsAt < to ? [{ ...training, startsAt }] : [],
        );
      }),
      http.patch<never, { startsAt: string }>(
        endpoint("events/event-a/schedule"),
        async ({ request }) => {
          const body = await request.json();
          moveTraining(body);
          startsAt = body.startsAt;
          return HttpResponse.json({ ...training, startsAt });
        },
      ),
    );
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 10, 2, 10) });
  });
  afterEach(() => vi.useRealTimers());

  it("moves a training to the day it's dropped on, keeping its time", async () => {
    render(
      <Provider store={createStore()}>
        <QueryClientProvider client={new QueryClient()}>
          <WeeklyCalendar viewSwitcher={null} />
        </QueryClientProvider>
      </Provider>,
    );
    expect(
      await screen.findByRole("article", { name: /Recall/ }),
    ).toHaveAttribute("draggable", "true");

    const thursday = screen.getByLabelText("Thursday, November 5, 2026");
    dropOn(thursday);

    expect(
      await within(thursday).findByRole("article", { name: /Recall/ }),
    ).toBeInTheDocument();
    expect(moveTraining).toHaveBeenCalledWith({
      startsAt: new Date(2026, 10, 5, 8).toISOString(),
      durationMinutes: 10,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
  });

  it("doesn't accept a training on a past day", async () => {
    vi.setSystemTime(new Date(2026, 10, 4, 10));
    render(
      <Provider store={createStore()}>
        <QueryClientProvider client={new QueryClient()}>
          <WeeklyCalendar viewSwitcher={null} />
        </QueryClientProvider>
      </Provider>,
    );
    await screen.findByRole("article", { name: /Recall/ });

    const monday = screen.getByLabelText("Monday, November 2, 2026");
    dropOn(monday);
    expect(
      within(monday).queryByRole("article", { name: /Recall/ }),
    ).toBeNull();
    expect(moveTraining).not.toHaveBeenCalled();
  });
});
