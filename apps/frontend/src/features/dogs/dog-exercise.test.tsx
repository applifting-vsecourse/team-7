import { toast } from "@heroui/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";

import { ThemeController } from "@/hooks/useTheme";
import { routeTree } from "@/routeTree.gen";
import { createPlusSubscription } from "@/test/fixtures/subscription";

import type { ScheduledEvent } from "@/features/events/api/eventsQueryOptions";

const state = vi.hoisted(() => ({
  events: [] as unknown[],
  assigned: true,
  status: "in_progress",
  goalStatus: "in_progress",
  fail: false as boolean | "dogLocked",
  archivedAt: null as string | null,
  remove: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
}));
const dog = {
  id: "dog-a",
  name: "Mája",
  avatarVersion: null,
  archivedAt: null,
  birthDate: null,
  breed: null,
  disciplines: [
    {
      id: "d1",
      name: "Obedience",
      description: null,
      goalCount: 1,
      completedGoalCount: 0,
      averageRating: null,
      lastTrainingAt: null,
      exerciseTraining: [],
      exerciseCount: 1,
    },
  ],
};
const exercise = {
  id: "e1",
  name: "Recall from play",
  procedure: "Call once and reward.",
  goal: {
    id: "g1",
    name: "Reliable recall",
    discipline: { id: "d1", name: "Obedience" },
  },
};
vi.mock("@/features/auth/lib/auth-client", () => ({
  authClient: {
    getSession: vi.fn(async () => ({
      data: {
        user: {
          id: "user-a",
          name: "Handler",
          email: "handler@example.com",
          emailVerified: true,
        },
      },
      error: null,
    })),
  },
}));
vi.mock("@/lib/api-client", () => ({
  api: {
    get: (path: string) => ({
      json: async () => {
        if (path === "users/me/subscription") return createPlusSubscription();
        if (path === "dogs") return [dog];
        if (path === "dogs/dog-a") return dog;
        if (path === "dogs/dog-a/exercises/e1") {
          if (state.fail === "dogLocked") {
            throw Object.assign(new Error("locked"), {
              subscriptionCode: "dogLocked",
            });
          }
          if (state.fail) throw new Error("offline");
          return {
            dog: { ...dog, archivedAt: state.archivedAt },
            exercise: {
              ...exercise,
              assigned: state.assigned,
              status: state.assigned ? state.status : null,
              goalStatus: state.assigned ? state.goalStatus : null,
            },
            events: state.events,
          };
        }
        if (path.endsWith("/selection")) {
          return {
            goals: [
              {
                goalId: "g1",
                status: state.goalStatus,
                exercises: state.assigned
                  ? [{ exerciseId: "e1", status: state.status }]
                  : [],
              },
            ],
          };
        }
        if (path === "disciplines/d1") {
          return {
            id: "d1",
            name: "Obedience",
            description: null,
            dogs: [],
            goals: [
              {
                id: "g1",
                name: "Reliable recall",
                criterion: null,
                dogs: [],
                exercises: [{ ...exercise, dogCount: 1 }],
              },
            ],
          };
        }
        if (path === "events/dogs/dog-a/exercises") {
          return [
            {
              id: "e1",
              name: exercise.name,
              status: "in_progress",
              goalId: "g1",
              goalName: "Reliable recall",
              goalStatus: "in_progress",
              disciplineId: "d1",
              disciplineName: "Obedience",
            },
          ];
        }
        throw new Error(`Unexpected GET ${path}`);
      },
    }),
    delete: async (path: string) => {
      state.remove(path);
      state.assigned = false;
    },
    post: async (path: string, options: unknown) => {
      state.post(path, options);
      state.assigned = true;
    },
    patch: async (path: string, options: { json: { status: string } }) => {
      await state.patch(path, options);
      state.status = options.json.status;
    },
  },
}));
const training = (
  id: string,
  date: string,
  rating: number | null,
): ScheduledEvent => ({
  id,
  kind: "exercise",
  dogId: dog.id,
  startsAt: date,
  completedAt: rating === null ? null : date,
  paused: false,
  hasVideo: false,
  durationMinutes: 15,
  rating,
  note: rating ? "Good work" : null,
  helped: [],
  dog,
  exercise,
});
function setup(path = "/dogs/dog-a/exercises/e1?lng=en") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [path] }),
    context: { queryClient: client },
    defaultPendingMinMs: 0,
  });
  const view = render(
    <QueryClientProvider client={client}>
      <ThemeController>
        <RouterProvider router={router} />
      </ThemeController>
    </QueryClientProvider>,
  );
  return { user: userEvent.setup(), router, ...view };
}
beforeEach(() => {
  vi.clearAllMocks();
  state.assigned = true;
  state.status = "in_progress";
  state.goalStatus = "in_progress";
  state.events = [];
  state.fail = false;
  state.archivedAt = null;
  toast.clear();
});
afterEach(() => {
  cleanup();
  toast.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("dog exercise detail page", () => {
  it("opens from an assigned exercise and keeps the selected language", async () => {
    const { user, router } = setup("/dogs/dog-a/disciplines/d1?lng=en");
    await user.click(
      await screen.findByRole("link", { name: "Recall from play" }),
    );
    expect(
      await screen.findByRole("heading", {
        name: "Recall from play",
        level: 1,
      }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/dogs/dog-a/exercises/e1");
    expect(router.state.location.search.lng).toBe("en");
  });
  it("shows an archived dog's paused exercise without status actions or planning", async () => {
    state.archivedAt = "2026-11-03T10:00:00.000Z";
    state.status = "paused";
    setup();
    expect(await screen.findByText("No training yet")).toBeInTheDocument();
    expect(screen.getByText("Paused")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: "More actions for exercise Recall from play",
      }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Schedule exercise" }),
    ).toBeNull();
  });
  it("shows the empty state and opens planning with the dog and exercise selected", async () => {
    const { user } = setup();
    expect(await screen.findByText("No training yet")).toBeInTheDocument();
    expect(screen.getByText("Call once and reward.")).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Rating trend" }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Schedule exercise" }));
    expect(
      await screen.findByRole("checkbox", { name: exercise.name }),
    ).toBeChecked();
  });
  it("shows one session without a chart and opens a read-only training dialog", async () => {
    state.events = [training("t1", "2026-10-20T08:00:00Z", 4)];
    const { user } = setup();
    expect(
      await screen.findByText(
        "The chart will appear after two or more training sessions",
      ),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Open training: Recall from play" }),
    );
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getByText("Good work")).toBeInTheDocument();
    expect(
      dialog.getByRole("img", { name: "4 out of 5 stars" }),
    ).toBeInTheDocument();
    expect(dialog.queryByRole("textbox")).not.toBeInTheDocument();
    expect(
      dialog.queryByRole("button", { name: "Training actions" }),
    ).not.toBeInTheDocument();
  });
  it("charts only completed sessions and includes overdue sessions in history", async () => {
    // The average covers the last 30 days, so pin today next to the fixtures.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-21T12:00:00Z"));
    onTestFinished(() => {
      vi.useRealTimers();
    });
    state.events = [
      training("t1", "2026-10-18T08:00:00Z", 3),
      training("t2", "2026-10-19T08:00:00Z", null),
      training("t3", "2026-10-20T08:00:00Z", 5),
    ];
    setup();
    const chart = within(
      await screen.findByRole("table", {
        name: "Rating trend",
        hidden: true,
      }),
    );
    expect(chart.getAllByRole("row")).toHaveLength(3);
    expect(chart.getAllByRole("cell").map((cell) => cell.textContent)).toEqual([
      "10/18",
      "3",
      "10/20",
      "5",
    ]);
    expect(
      screen.getAllByRole("button", {
        name: "Open training: Recall from play",
      }),
    ).toHaveLength(3);
    expect(screen.getByText("4.0 / 5")).toBeInTheDocument();
    // No clicker measurements: "—" and how to measure instead of the chart.
    expect(
      within(
        screen.getByText("Average success rate over 30 days").parentElement!,
      ).getByText("—"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/The chart will appear after two measured sessions/),
    ).toBeInTheDocument();
  });
  it("shows the 30-day success rate and charts only measured sessions", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-21T12:00:00Z"));
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const measured = (
      id: string,
      date: string,
      successfulAttempts: number,
      totalAttempts: number,
    ) => ({ ...training(id, date, 4), successfulAttempts, totalAttempts });
    state.events = [
      measured("t1", "2026-10-17T08:00:00Z", 3, 4),
      training("t2", "2026-10-18T08:00:00Z", 5),
      measured("t3", "2026-10-19T08:00:00Z", 4, 6),
    ];
    setup();
    const table = await screen.findByRole("table", {
      name: "Success rate trend",
      hidden: true,
    });
    expect(
      within(table).getAllByRole("row", { hidden: true }).slice(1),
    ).toHaveLength(2);
    expect(within(table).getByText("75%")).toBeInTheDocument();
    expect(within(table).getByText("67%")).toBeInTheDocument();
    // All successful attempts over all attempts, not an average of rates.
    expect(screen.getByText("70%")).toBeInTheDocument();
  });
  it("compares the first and last three measured sessions and flags personal bests", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-21T12:00:00Z"));
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const measured = (id: string, day: number, successfulAttempts: number) => ({
      ...training(id, `2026-10-${String(day).padStart(2, "0")}T08:00:00Z`, 4),
      successfulAttempts,
      totalAttempts: 10,
    });
    state.events = [
      measured("t1", 10, 3),
      measured("t2", 11, 4),
      measured("t3", 12, 5),
      measured("t4", 13, 4),
      measured("t5", 14, 8),
      measured("t6", 15, 9),
    ];
    setup();
    expect(await screen.findByText("At the start")).toBeInTheDocument();
    // 70 % now against 40 % at the start: an improvement, shown as a chip.
    expect(await screen.findByText("+30 pts")).toBeInTheDocument();
    const table = screen.getByRole("table", {
      name: "Success rate trend",
      hidden: true,
    });
    expect(
      within(table).getAllByText(/Personal best/, { exact: false }),
    ).toHaveLength(4);
  });

  it("offers mastery after three measured sessions above 80 % and celebrates the change", async () => {
    const measured = (
      id: string,
      date: string,
      successfulAttempts: number,
    ) => ({
      ...training(id, date, 4),
      successfulAttempts,
      totalAttempts: 10,
    });
    state.events = [
      measured("t1", "2026-10-17T08:00:00Z", 8),
      measured("t2", "2026-10-18T08:00:00Z", 9),
      measured("t3", "2026-10-19T08:00:00Z", 10),
    ];
    const { user } = setup();
    const prompt = await screen.findByText(
      "Mája has got this exercise: the last 3 measured sessions were above 80%. Mark it as mastered?",
    );
    await user.click(
      within(prompt.closest(".alert") as HTMLElement).getByRole("button", {
        name: "Mark as mastered",
      }),
    );
    expect(state.patch).toHaveBeenCalledWith(
      "dogs/dog-a/disciplines/d1/goals/g1/exercises/e1",
      { json: { status: "mastered" } },
    );
    const chip = await screen.findByText("Mastered");
    expect(chip.closest(".chip")).toHaveClass("animate-celebrate");
    expect(prompt).not.toBeInTheDocument();
  });
  it("does not offer mastery below 80 %, for a paused goal or a read-only dog", async () => {
    const measured = (id: string, successfulAttempts: number) => ({
      ...training(id, `2026-10-1${id}T08:00:00Z`, 4),
      successfulAttempts,
      totalAttempts: 10,
    });
    state.events = [measured("7", 9), measured("8", 7), measured("9", 10)];
    const first = setup();
    expect(
      await screen.findByRole("heading", { name: "Success rate trend" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/has got this exercise/)).not.toBeInTheDocument();
    first.unmount();
    state.events = [measured("7", 9), measured("8", 9), measured("9", 10)];
    for (const change of [
      () => (state.goalStatus = "paused"),
      () => (state.archivedAt = "2026-11-03T10:00:00.000Z"),
    ]) {
      state.goalStatus = "in_progress";
      state.archivedAt = null;
      change();
      const view = setup();
      expect(
        await screen.findByRole("heading", { name: "Success rate trend" }),
      ).toBeInTheDocument();
      expect(
        screen.queryByText(/has got this exercise/),
      ).not.toBeInTheDocument();
      view.unmount();
    }
  });
  it("removes the assignment, returns to the discipline, and restores it using Undo", async () => {
    const success = vi.spyOn(toast, "success");
    const { user, router, unmount } = setup();
    await user.click(
      await screen.findByRole("button", {
        name: "More actions for exercise Recall from play",
      }),
    );
    await user.click(
      await screen.findByRole("menuitem", { name: /Unassign exercise/ }),
    );
    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/dogs/dog-a/disciplines/d1"),
    );
    expect(state.remove).toHaveBeenCalledWith(
      "dogs/dog-a/disciplines/d1/goals/g1/exercises/e1",
    );
    const undo = success.mock.calls.find(
      ([message]) =>
        message === "Exercise removed. Training history has been kept.",
    )?.[1]?.actionProps?.onPress;
    expect(undo).toBeTypeOf("function");
    unmount();
    undo?.({} as never);
    await waitFor(() =>
      expect(state.post).toHaveBeenCalledWith(
        "dogs/dog-a/disciplines/d1/goals/g1/exercises",
        { json: { exerciseId: "e1" } },
      ),
    );
    expect(state.assigned).toBe(true);
  });
  it("shows query failures with a retry action", async () => {
    state.fail = true;
    const { user } = setup();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load the exercise",
    );
    state.fail = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("heading", {
        name: "Recall from play",
        level: 1,
      }),
    ).toBeInTheDocument();
  });
  it("shows the locked-dog panel instead of a retry for a dog locked on Free", async () => {
    state.fail = "dogLocked";
    setup();
    expect((await screen.findAllByText("This dog is locked"))[0]).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Try again" }),
    ).not.toBeInTheDocument();
  });
  it.each([
    [
      "in_progress",
      ["Pause exercise", "Mark as mastered", "Unassign exercise"],
    ],
    [
      "paused",
      ["Return to in progress", "Mark as mastered", "Unassign exercise"],
    ],
    [
      "mastered",
      ["Return to in progress", "Pause exercise", "Unassign exercise"],
    ],
  ])("offers a %s exercise the other two statuses", async (status, labels) => {
    state.status = status;
    const { user } = setup();
    await user.click(
      await screen.findByRole("button", {
        name: "More actions for exercise Recall from play",
      }),
    );
    const items = await screen.findAllByRole("menuitem");
    expect(items).toHaveLength(labels.length);
    labels.forEach((label, index) =>
      expect(items[index]).toHaveTextContent(new RegExp(`^${label}`)),
    );
  });
  it("pauses the exercise at once, confirms after saving and stops offering scheduling", async () => {
    const success = vi.spyOn(toast, "success");
    let save!: () => void;
    state.patch.mockImplementation(
      () => new Promise<void>((resolve) => (save = resolve)),
    );
    const { user } = setup();
    expect(
      await screen.findByRole("button", { name: "Schedule exercise" }),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", {
        name: "More actions for exercise Recall from play",
      }),
    );
    await user.click(
      await screen.findByRole("menuitem", { name: /^Pause exercise/ }),
    );
    expect(await screen.findByText("Paused")).toBeInTheDocument();
    expect(state.patch).toHaveBeenCalledWith(
      "dogs/dog-a/disciplines/d1/goals/g1/exercises/e1",
      { json: { status: "paused" } },
    );
    expect(success).not.toHaveBeenCalled();
    save();
    await waitFor(() =>
      expect(success).toHaveBeenCalledWith("Exercise paused", {
        description: "Recall from play won't be offered when scheduling.",
      }),
    );
    expect(
      screen.queryByRole("button", { name: "Schedule exercise" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(
        "This exercise is paused. To schedule it, return it to in progress in the menu.",
      ),
    ).toBeInTheDocument();
  });
  it("returns to the saved status and offers a retry when saving fails", async () => {
    const danger = vi.spyOn(toast, "danger");
    state.patch.mockRejectedValueOnce(new Error("Internal Server Error"));
    const { user } = setup();
    await user.click(
      await screen.findByRole("button", {
        name: "More actions for exercise Recall from play",
      }),
    );
    await user.click(
      await screen.findByRole("menuitem", { name: /^Mark as mastered/ }),
    );
    await waitFor(() =>
      expect(danger).toHaveBeenCalledWith(
        "Could not save the status.",
        expect.objectContaining({ timeout: 0 }),
      ),
    );
    expect(screen.queryByText("Mastered")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Schedule exercise" }),
    ).toBeInTheDocument();
    danger.mock.calls[0]![1]!.actionProps!.onPress?.({} as never);
    expect(await screen.findByText("Mastered")).toBeInTheDocument();
    expect(state.patch).toHaveBeenCalledTimes(2);
  });
  it.each([
    ["mastered", "in_progress", "Mastered", "This exercise is mastered."],
    [
      "in_progress",
      "paused",
      "Goal paused",
      "The goal Reliable recall is paused.",
    ],
    [
      "in_progress",
      "completed",
      null,
      "The goal Reliable recall is completed.",
    ],
  ])(
    "explains why a %s exercise of a %s goal can't be scheduled",
    async (status, goalStatus, chip, reason) => {
      state.status = status;
      state.goalStatus = goalStatus;
      setup();
      expect(
        await screen.findByText(new RegExp(`^${reason}`)),
      ).toBeInTheDocument();
      if (chip) expect(screen.getByText(chip)).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Schedule exercise" }),
      ).not.toBeInTheDocument();
    },
  );
});
