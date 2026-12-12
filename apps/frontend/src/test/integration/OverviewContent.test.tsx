import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createStore, Provider } from "jotai";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { selectedDogIdsAtom } from "@/entities/dog/atoms/selectedDogIdsAtom";
import { eventsKey } from "@/entities/event/api/eventsQueryOptions";
import i18n from "@/i18n";
import { api } from "@/lib/api-client";
import { createPlusSubscription } from "@/test/fixtures/subscription";

import { Calendar } from "@/features/events/components/Calendar";
import { ScheduleExerciseDialog } from "@/features/events/components/ScheduleExerciseDialog";
import { OverviewContent } from "@/features/overview/components/OverviewContent";

const state = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@/lib/api-client", () => ({
  api: {
    get: vi.fn((path: string) => ({
      json:
        path === "users/me/subscription"
          ? async () => createPlusSubscription()
          : state.get,
    })),
  },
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
    streakDays: 3,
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
        <OverviewContent
          Calendar={Calendar}
          ScheduleExerciseDialog={ScheduleExerciseDialog}
        />
      </QueryClientProvider>
    </Provider>,
  );
  return { store, client };
}

beforeEach(() => {
  vi.clearAllMocks();
  state.get.mockResolvedValue(data);
});

describe("overview backend data", () => {
  it.each([
    {
      language: "en",
      label: "Repeating",
      regions: ["Today", "Tomorrow", "Unfinished exercises"],
    },
    {
      language: "cs",
      label: "Opakuje se",
      regions: ["Dnes", "Zítra", "Nesplněná cvičení"],
    },
  ])(
    "shows series indicators in every overview column ($language)",
    async ({ language, label, regions }) => {
      await i18n.changeLanguage(language);
      const seriesId = "weekly-recall";
      const repeating = (id: string, startsAt: string) => ({
        ...event(id, startsAt),
        seriesId,
      });
      state.get.mockResolvedValue({
        ...data,
        events: [
          repeating("Today recall", "2026-10-26T10:00:00"),
          repeating("Tomorrow recall", "2026-10-27T10:00:00"),
          repeating("Overdue recall", "2026-10-24T10:00:00"),
          // Same series and exercise, but a separate unfinished occurrence.
          {
            ...repeating("Earlier recall", "2026-10-23T10:00:00"),
            exercise: event("Overdue recall", "2026-10-24T10:00:00").exercise,
          },
          { ...event("One-off", "2026-10-26T11:00:00"), seriesId: null },
          event("Legacy one-off", "2026-10-27T11:00:00"),
        ],
      });
      renderOverview();
      await screen.findByText("Today recall");
      for (const [index, region] of regions.entries()) {
        const column = within(screen.getByRole("region", { name: region }));
        expect(column.getAllByRole("img", { name: label })).toHaveLength(
          index === 2 ? 2 : 1,
        );
        expect(column.getAllByRole("article")).toHaveLength(2);
      }
      for (const name of ["One-off", "Legacy one-off"]) {
        expect(
          within(screen.getByRole("article", { name })).queryByRole("img", {
            name: label,
          }),
        ).not.toBeInTheDocument();
      }
      const overdue = within(screen.getByRole("region", { name: regions[2] }));
      expect(
        overdue.getAllByRole("article", { name: "Overdue recall" }),
      ).toHaveLength(2);
      expect(overdue.getAllByRole("article")[0]).toHaveTextContent(
        language === "cs" ? "23. 10." : "10/23",
      );
    },
  );

  it("renders real statistics and groups actionable events by their local training day", async () => {
    renderOverview();
    expect(
      await screen.findByText("Completed 2 of 5 exercises"),
    ).toBeInTheDocument();
    const today = within(screen.getByRole("region", { name: "Today" }));
    expect(today.getAllByRole("article")).toHaveLength(2);
    expect(
      today.getByRole("button", { name: "Open training: Recall" }),
    ).toBeInTheDocument();
    expect(today.getByText("Completed today")).toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: "Tomorrow" })).getByText(
        "Stay",
      ),
    ).toBeInTheDocument();
    expect(
      within(
        screen.getByRole("region", { name: "Unfinished exercises" }),
      ).getByText("Slalom"),
    ).toBeInTheDocument();
    expect(screen.getByText("1 h 20 min")).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith(
      "overview",
      expect.objectContaining({
        searchParams: {
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
      }),
    );
  });

  it("refetches for dog selection, preserves an empty selection, and refreshes after event mutations", async () => {
    const { store, client } = renderOverview();
    await screen.findByText("Recall");
    state.get.mockResolvedValue({
      ...data,
      events: [],
      stats: { ...data.stats, satisfaction: null, satisfactionHistory: [] },
    });
    act(() => store.set(selectedDogIdsAtom, ["dog-b"]));
    await waitFor(() =>
      expect(screen.queryByText("Recall")).not.toBeInTheDocument(),
    );
    expect(await screen.findAllByText("No exercises to display.")).toHaveLength(
      3,
    );
    expect(screen.getByText("No ratings yet")).toBeInTheDocument();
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
