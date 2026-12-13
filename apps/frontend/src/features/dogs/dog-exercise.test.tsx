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
import { http, HttpResponse } from "msw";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";
import { ZodError, type z } from "zod";

import {
  dogExerciseQueryOptions,
  type dogExerciseDetailSchema,
} from "@/entities/dog/api/dogExerciseQueryOptions";
import type {
  ExerciseStatus,
  GoalStatus,
} from "@/entities/dog/schemas/statusSchema";
import type {
  eventSchema,
  planningExerciseSchema,
} from "@/entities/event/api/eventsQueryOptions";
import { ThemeController } from "@/hooks/useTheme";
import { routeTree } from "@/routeTree.gen";
import { endpoint } from "@/test/endpoint";
import { createOnboarding } from "@/test/fixtures/onboarding";
import { createPlusSubscription } from "@/test/fixtures/subscription";
import { server } from "@/test/msw";

const exercisePath = endpoint("dogs/dog-a/exercises/e1");
const assignmentPath = endpoint(
  "dogs/dog-a/disciplines/d1/goals/g1/exercises/e1",
);
const assignmentsPath = endpoint(
  "dogs/dog-a/disciplines/d1/goals/g1/exercises",
);

let events: z.input<typeof eventSchema>[];
let assigned: boolean;
let status: ExerciseStatus;
let goalStatus: GoalStatus;
let archivedAt: string | null;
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
const discipline = {
  id: "d1",
  name: "Obedience",
  description: null,
  category: null,
  catalogKey: null,
  dogCount: 0,
  dogs: [],
  goals: [
    {
      id: "g1",
      name: "Reliable recall",
      criterion: null,
      dogCount: 0,
      dogs: [],
      exercises: [{ ...exercise, dogCount: 1 }],
    },
  ],
};
const planningExercise: z.input<typeof planningExerciseSchema> = {
  id: "e1",
  name: exercise.name,
  status: "in_progress",
  goalId: "g1",
  goalName: "Reliable recall",
  goalStatus: "in_progress",
  disciplineId: "d1",
  disciplineName: "Obedience",
};
const exerciseDetail = (): z.input<typeof dogExerciseDetailSchema> => ({
  dog: { ...dog, archivedAt },
  exercise: {
    ...exercise,
    assigned,
    status: assigned ? status : null,
    goalStatus: assigned ? goalStatus : null,
  },
  events,
});
const training = (
  id: string,
  date: string,
  rating: number | null,
): z.input<typeof eventSchema> => ({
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
  assigned = true;
  status = "in_progress";
  goalStatus = "in_progress";
  events = [];
  archivedAt = null;
  server.use(
    http.get(endpoint("users/me/subscription"), () =>
      HttpResponse.json(createPlusSubscription()),
    ),
    http.get(endpoint("dogs"), () => HttpResponse.json([dog])),
    http.get(endpoint("dogs/archived"), () => HttpResponse.json([])),
    http.get(endpoint("dogs/dog-a"), () => HttpResponse.json(dog)),
    http.get(endpoint("events"), () => HttpResponse.json([])),
    http.get(endpoint("onboarding"), () =>
      HttpResponse.json(createOnboarding({ status: "dismissed" })),
    ),
    http.get(exercisePath, () => HttpResponse.json(exerciseDetail())),
    http.get(endpoint("dogs/dog-a/disciplines/d1/selection"), () =>
      HttpResponse.json({
        goals: [
          {
            goalId: "g1",
            status: goalStatus,
            exercises: assigned ? [{ exerciseId: "e1", status }] : [],
          },
        ],
      }),
    ),
    http.get(endpoint("disciplines/d1"), () => HttpResponse.json(discipline)),
    http.get(endpoint("events/dogs/dog-a/exercises"), () =>
      HttpResponse.json([planningExercise]),
    ),
  );
  toast.clear();
});
afterEach(() => {
  cleanup();
  toast.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("dog exercise detail page", () => {
  it("rejects malformed exercise detail without caching it", async () => {
    server.use(
      http.get(exercisePath, () =>
        HttpResponse.json({ ...exerciseDetail(), events: null }),
      ),
    );
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const query = dogExerciseQueryOptions("user-a", "dog-a", "e1");
    await expect(client.fetchQuery(query)).rejects.toBeInstanceOf(ZodError);
    expect(client.getQueryData(query.queryKey)).toBeUndefined();
  });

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
    archivedAt = "2026-11-03T10:00:00.000Z";
    status = "paused";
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
    events = [training("t1", "2026-10-20T08:00:00Z", 4)];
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
    events = [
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
      "10/18/2026",
      "3",
      "10/20/2026",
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
    events = [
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
  it("removes the assignment, returns to the discipline, and restores it using Undo", async () => {
    const success = vi.spyOn(toast, "success");
    const restoreExercise = vi.fn();
    server.use(
      http.delete(assignmentPath, () => {
        assigned = false;
        return new HttpResponse(null, { status: 204 });
      }),
      http.post(assignmentsPath, async ({ request }) => {
        restoreExercise(await request.json());
        assigned = true;
        return HttpResponse.json(
          { exerciseId: "e1", status: "in_progress" },
          { status: 201 },
        );
      }),
    );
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
    expect(assigned).toBe(false);
    const undo = success.mock.calls.find(
      ([message]) =>
        message === "Exercise removed. Training history has been kept.",
    )?.[1]?.actionProps?.onPress;
    expect(undo).toBeTypeOf("function");
    unmount();
    undo?.({} as never);
    await waitFor(() =>
      expect(restoreExercise).toHaveBeenCalledExactlyOnceWith({
        exerciseId: "e1",
      }),
    );
    expect(assigned).toBe(true);
  });
  it("shows query failures with a retry action", async () => {
    server.use(
      http.get(exercisePath, () => HttpResponse.error(), { once: true }),
    );
    const { user } = setup();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load the exercise",
    );
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("heading", {
        name: "Recall from play",
        level: 1,
      }),
    ).toBeInTheDocument();
  });
  it("shows the locked-dog panel instead of a retry for a dog locked on Free", async () => {
    server.use(
      http.get(exercisePath, () =>
        HttpResponse.json(
          {
            code: "dogLocked",
            message: "This action requires Plus or an active dog selection",
          },
          { status: 403 },
        ),
      ),
    );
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
  ] as const)(
    "offers a %s exercise the other two statuses",
    async (exerciseStatus, labels) => {
      status = exerciseStatus;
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
    },
  );
  it("pauses the exercise at once, confirms after saving and stops offering scheduling", async () => {
    const success = vi.spyOn(toast, "success");
    const response = Promise.withResolvers<void>();
    server.use(
      http.patch<never, { status: ExerciseStatus }>(
        assignmentPath,
        async ({ request }) => {
          const body = await request.json();
          await response.promise;
          status = body.status;
          return HttpResponse.json({ exerciseId: "e1", status });
        },
      ),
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
    expect(success).not.toHaveBeenCalled();
    response.resolve();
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
    server.use(
      http.patch(
        assignmentPath,
        () =>
          HttpResponse.json(
            { message: "Internal server error" },
            { status: 500 },
          ),
        { once: true },
      ),
      http.patch<never, { status: ExerciseStatus }>(
        assignmentPath,
        async ({ request }) => {
          ({ status } = await request.json());
          return HttpResponse.json({ exerciseId: "e1", status });
        },
      ),
    );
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
    await waitFor(() => expect(status).toBe("mastered"));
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
  ] as const)(
    "explains why a %s exercise of a %s goal can't be scheduled",
    async (exerciseStatus, currentGoalStatus, chip, reason) => {
      status = exerciseStatus;
      goalStatus = currentGoalStatus;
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
