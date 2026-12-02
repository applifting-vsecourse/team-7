import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createStore, Provider } from "jotai";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api-client";
import { createPlusSubscription } from "@/test/fixtures/subscription";

import { selectedDogIdsAtom } from "@/features/dogs/atoms/selectedDogIdsAtom";
import { eventsKey } from "@/features/events/api/eventsQueryOptions";

import { OverviewContent } from "./OverviewContent";

const state = vi.hoisted(() => ({ get: vi.fn(), events: vi.fn() }));
vi.mock("@/lib/api-client", () => ({
  api: {
    get: vi.fn((path: string) => ({
      json:
        path === "users/me/subscription"
          ? async () => createPlusSubscription()
          : path === "events"
            ? state.events
            : state.get,
    })),
  },
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    className,
  }: {
    children: ReactNode;
    className?: string;
  }) => (
    <a href="/calendar" className={className}>
      {children}
    </a>
  ),
}));
vi.mock("@/features/auth/hooks/useSession", () => ({
  useSession: () => ({ user: { id: "owner" } }),
}));

const event = (
  id: string,
  startsAt: string,
  completedAt: string | null = null,
) => ({
  id,
  kind: "exercise",
  dogId: "dog-a",
  startsAt,
  completedAt,
  paused: false,
  hasVideo: false,
  durationMinutes: 20,
  rating: completedAt ? 4 : null,
  note: null,
  dog: { id: "dog-a", name: "Buddy", avatarVersion: null },
  exercise: {
    id,
    name: id,
    procedure: null,
    goal: {
      id: "goal",
      name: "Goal",
      discipline: { id: "discipline", name: "Obedience" },
    },
  },
});
const data = {
  today: "2026-10-26",
  tomorrow: "2026-10-27",
  stats: {
    weekStart: "2026-10-26",
    weekEnd: "2026-11-01",
    completedExercises: 2,
    plannedExercises: 5,
    streakWeeks: 3,
    trainingMinutes: 80,
    satisfaction: 4,
    satisfactionHistory: [
      { weekStart: "2026-10-19", rating: 3 },
      { weekStart: "2026-10-26", rating: 4 },
    ],
  },
  events: [
    event("Recall", "2026-10-26T10:00:00"),
    event("Stay", "2026-10-27T10:00:00"),
    event("Slalom", "2026-01-01T10:00:00"),
    event("Completed today", "2026-10-25T10:00:00", "2026-10-26T11:00:00"),
  ],
  neglected: [] as unknown[],
};

function renderOverview() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const store = createStore();
  render(
    <Provider store={store}>
      <QueryClientProvider client={client}>
        <OverviewContent />
      </QueryClientProvider>
    </Provider>,
  );
  return { store, client };
}

beforeEach(() => {
  vi.clearAllMocks();
  state.get.mockResolvedValue(data);
  state.events.mockResolvedValue(data.events);
});

describe("overview backend data", () => {
  it("shows this week's progress, the chosen day's trainings and the overdue ones (US-019)", async () => {
    const user = userEvent.setup();
    renderOverview();
    expect(
      await screen.findByText("Completed 2 of 5 exercises"),
    ).toBeInTheDocument();
    expect(screen.getByText("1 h 20 min")).toBeInTheDocument();
    const agenda = within(screen.getByRole("region", { name: "Calendar" }));
    expect(
      await agenda.findByRole("button", { name: "Open training: Recall" }),
    ).toBeInTheDocument();
    expect(agenda.getByText("Completed today")).toBeInTheDocument();
    expect(agenda.queryByText("Stay")).not.toBeInTheDocument();
    await user.click(agenda.getByRole("radio", { name: /^Tuesday/ }));
    expect(await agenda.findByText("Stay")).toBeInTheDocument();

    const overdue = within(
      screen.getByRole("region", { name: "Unfinished exercises" }),
    );
    expect(overdue.queryByText("Slalom")).not.toBeInTheDocument();
    await user.click(overdue.getByRole("button", { name: "Show 1 older" }));
    expect(overdue.getByText("Slalom")).toBeInTheDocument();
    expect(
      overdue.getByRole("button", { name: "Move to today: Slalom" }),
    ).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith(
      "overview",
      expect.objectContaining({
        searchParams: {
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
      }),
    );
  });

  it("shows the week agenda in this week and the last-week recap in statistics", async () => {
    const user = userEvent.setup();
    state.get.mockResolvedValue({
      ...data,
      weeklyRecap: {
        weekStart: "2026-10-19",
        weekEnd: "2026-10-25",
        completed: 7,
        minutes: 140,
        dogs: [{ id: "dog-a", name: "Buddy" }],
        biggestGain: null,
        nextWeek: { weekStart: "2026-10-26", planned: [1, 1, 1, 1, 1, 0, 0] },
      },
    });
    renderOverview();
    await screen.findByText("Completed 2 of 5 exercises");
    expect(
      screen.getByRole("region", { name: "Calendar" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Weekly trends" })).toBeNull();
    await user.click(screen.getByRole("tab", { name: "Statistics" }));
    expect(
      await screen.findByRole("heading", { name: "Weekly trends" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Calendar" })).toBeNull();
    expect(
      screen.getByRole("heading", { name: /last week/i }),
    ).toBeInTheDocument();
  });

  it("refetches for dog selection, preserves an empty selection, and refreshes after event mutations", async () => {
    const { store, client } = renderOverview();
    await screen.findByText("Recall");
    state.events.mockResolvedValue([]);
    state.get.mockResolvedValue({
      ...data,
      events: [],
      stats: { ...data.stats, satisfaction: null, satisfactionHistory: [] },
    });
    act(() => store.set(selectedDogIdsAtom, ["dog-b"]));
    await waitFor(() =>
      expect(screen.queryByText("Recall")).not.toBeInTheDocument(),
    );
    expect(
      await screen.findByText("Nothing planned for this day."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Nothing left behind in the last week."),
    ).toBeInTheDocument();
    expect(api.get).toHaveBeenLastCalledWith(
      "overview",
      expect.objectContaining({
        searchParams: {
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          dogIds: "dog-b",
        },
      }),
    );
    act(() => store.set(selectedDogIdsAtom, []));
    await waitFor(() =>
      expect(api.get).toHaveBeenLastCalledWith(
        "overview",
        expect.objectContaining({
          searchParams: {
            timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            dogIds: "",
          },
        }),
      ),
    );
    const calls = state.get.mock.calls.length;
    await act(() => client.invalidateQueries({ queryKey: eventsKey("owner") }));
    expect(state.get.mock.calls.length).toBeGreaterThan(calls);
  });

  it("shows the neglected disciplines of the selected dogs", async () => {
    const neglected = (dog: string, discipline: string) => ({
      dog: { id: dog, name: dog, avatarVersion: null },
      discipline: { id: discipline, name: discipline },
      lastTrainedAt: null,
    });
    state.get.mockResolvedValue({
      ...data,
      neglected: [neglected("Buddy", "Agility")],
    });
    const { store } = renderOverview();
    expect(await screen.findByText("Buddy · Agility")).toBeInTheDocument();
    state.get.mockResolvedValue({
      ...data,
      neglected: [neglected("Rex", "Nosework")],
    });
    act(() => store.set(selectedDogIdsAtom, ["Rex"]));
    expect(await screen.findByText("Rex · Nosework")).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByText("Buddy · Agility")).not.toBeInTheDocument(),
    );
  });

  it("shows loading and supports retrying a failed request", async () => {
    state.get.mockReturnValueOnce(new Promise(() => {}));
    const { client } = renderOverview();
    expect(screen.getByRole("status")).toHaveTextContent("Loading overview");
    state.get.mockRejectedValueOnce(new Error("Network failed"));
    await act(async () => {
      await client.cancelQueries();
      await client.invalidateQueries();
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load the overview",
    );
    state.get.mockResolvedValue(data);
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Recall")).toBeInTheDocument();
  });
});
