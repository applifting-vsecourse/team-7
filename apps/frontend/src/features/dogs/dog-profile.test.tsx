import { toast } from "@heroui/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createStore, Provider } from "jotai";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ZodError, type z } from "zod";

import {
  type DogProfile,
  dogProfileQueryOptions,
} from "@/entities/dog/api/dogProfileQueryOptions";
import type {
  ExerciseStatus,
  GoalStatus,
} from "@/entities/dog/schemas/statusSchema";
import type { eventSchema } from "@/entities/event/api/eventsQueryOptions";
import { ThemeController } from "@/hooks/useTheme";
import { routeTree } from "@/routeTree.gen";
import { endpoint } from "@/test/endpoint";
import { createDisciplineDetail } from "@/test/fixtures/discipline";
import { createOnboarding } from "@/test/fixtures/onboarding";
import { createPlusSubscription } from "@/test/fixtures/subscription";
import { server } from "@/test/msw";

vi.mock("@/features/auth/lib/auth-client", () => ({
  authClient: {
    getSession: vi.fn(async () => ({
      data: {
        user: {
          id: "user-1",
          name: "Handler",
          email: "handler@example.com",
          emailVerified: true,
        },
      },
      error: null,
    })),
  },
}));

const emptyDog: DogProfile = {
  id: "dog-1",
  name: "Mája",
  breed: "Retriever",
  birthDate: "2021-01-01T00:00:00.000Z",
  avatarVersion: null,
  archivedAt: null,
  disciplines: [],
};
const discipline = createDisciplineDetail();
const dogPath = endpoint("dogs/dog-1");
const disciplineDetailPath = endpoint("disciplines/d1");
const selectionPath = endpoint("dogs/dog-1/disciplines/d1/selection");
const goalPath = endpoint("dogs/dog-1/disciplines/d1/goals/g1");
const summary = {
  averageRating: null,
  lastTrainingAt: null,
  exerciseTraining: [],
  id: "d1",
  name: "Obedience",
  description: null,
  category: null,
  catalogKey: null,
  goalCount: 2,
  exerciseCount: 2,
  dogs: [],
};

function renderRoute(path = "/dogs/dog-1?lng=en") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [path] }),
    context: { queryClient },
    defaultPendingMinMs: 0,
  });
  render(
    <Provider store={createStore()}>
      <QueryClientProvider client={queryClient}>
        <ThemeController>
          <RouterProvider router={router} />
        </ThemeController>
      </QueryClientProvider>
    </Provider>,
  );
  return router;
}

beforeEach(() => {
  vi.clearAllMocks();
  server.use(
    http.get(endpoint("users/me/subscription"), () =>
      HttpResponse.json(createPlusSubscription()),
    ),
    http.get(endpoint("events"), () => HttpResponse.json([])),
    http.get(endpoint("dogs/:dogId/share"), () =>
      HttpResponse.json({ share: null }),
    ),
    http.get(endpoint("onboarding"), () =>
      HttpResponse.json(createOnboarding({ status: "dismissed" })),
    ),
    http.get(endpoint("catalog"), () => HttpResponse.json({ categories: [] })),
    http.get(endpoint("dogs"), () => HttpResponse.json([emptyDog])),
    http.get(endpoint("dogs/archived"), () => HttpResponse.json([])),
    http.get(dogPath, () => HttpResponse.json(emptyDog)),
    http.get(endpoint("disciplines"), () => HttpResponse.json([summary])),
    http.get(disciplineDetailPath, () => HttpResponse.json(discipline)),
    http.get(selectionPath, () => HttpResponse.json({ goals: [] })),
  );
  vi.spyOn(window, "matchMedia").mockImplementation((media) => ({
    matches: false,
    media,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
});
afterEach(() => vi.restoreAllMocks());

describe("dog profile", () => {
  it("rejects a malformed dog profile without caching it", async () => {
    server.use(
      http.get(dogPath, () =>
        HttpResponse.json({ ...emptyDog, disciplines: null }),
      ),
    );
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const query = dogProfileQueryOptions("user-1", "dog-1");
    await expect(client.fetchQuery(query)).rejects.toBeInstanceOf(ZodError);
    expect(client.getQueryData(query.queryKey)).toBeUndefined();
  });

  it("shows the discipline's 30-day average on its card and detail, preserving language", async () => {
    server.use(
      http.get(dogPath, () =>
        HttpResponse.json({
          ...emptyDog,
          disciplines: [
            {
              ...summary,
              completedGoalCount: 0,
              averageRating: 11 / 3,
              averageSuccessRate: 0.72,
              lastTrainingAt: "2026-10-20T12:00:00Z",
              exerciseTraining: [
                { exerciseId: "e1", lastTrainingAt: "2026-10-20T12:00:00Z" },
              ],
            },
          ],
        }),
      ),
    );
    server.use(
      http.get(selectionPath, () =>
        HttpResponse.json({
          goals: [
            {
              goalId: "g1",
              status: "in_progress",
              exercises: [{ exerciseId: "e1", status: "in_progress" }],
            },
          ],
        }),
      ),
    );
    const user = userEvent.setup();
    const router = renderRoute();
    expect(await screen.findByText("3.7 / 5")).toBeInTheDocument();
    expect(screen.getByText(/Last training:/)).toHaveAttribute(
      "datetime",
      "2026-10-20T12:00:00Z",
    );
    expect(screen.queryByText("No ratings yet")).not.toBeInTheDocument();
    expect(
      within(screen.getByText("Average success rate").parentElement!).getByText(
        "72%",
      ),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: /Obedience/ }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "Obedience" }),
    ).toBeInTheDocument();
    expect(screen.getByText("3.7 / 5")).toBeInTheDocument();
    expect(screen.getByText("Average rating (30 days)")).toBeInTheDocument();
    expect(screen.getByText(/Last training:/)).toHaveAttribute(
      "datetime",
      "2026-10-20T12:00:00Z",
    );
    expect(screen.queryByText("No training yet")).not.toBeInTheDocument();
    expect(router.state.location.search.lng).toBe("en");
  });

  it("keeps the empty rating states when a discipline has no recent rated training", async () => {
    server.use(
      http.get(dogPath, () =>
        HttpResponse.json({
          ...emptyDog,
          disciplines: [{ ...summary, completedGoalCount: 0 }],
        }),
      ),
    );
    const user = userEvent.setup();
    renderRoute();
    expect(await screen.findByText("No ratings yet")).toBeInTheDocument();
    expect(
      within(screen.getByText("Average success rate").parentElement!).getByText(
        "—",
      ),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: /Obedience/ }));
    const label = await screen.findByText("Average rating (30 days)");
    expect(within(label.parentElement!).getByText("—")).toBeInTheDocument();
  });

  it("counts this dog's weekly sessions instead of showing a placeholder", async () => {
    server.use(
      http.get(dogPath, () =>
        HttpResponse.json({
          ...emptyDog,
          disciplines: [{ ...summary, completedGoalCount: 0 }],
        }),
      ),
    );
    const session: z.input<typeof eventSchema> = {
      id: "session-a",
      kind: "exercise",
      dogId: "dog-1",
      startsAt: "2026-10-25T08:00:00Z",
      durationMinutes: 10,
      rating: null,
      note: null,
      completedAt: null,
      paused: false,
      hasVideo: false,
      dog: { id: "dog-1", name: "Mája", avatarVersion: null },
      exercise: {
        id: "e1",
        name: "Recall",
        procedure: null,
        goal: {
          id: "g1",
          name: "Recall",
          discipline: { id: "d1", name: "Obedience" },
        },
      },
    };
    server.use(
      http.get(endpoint("events"), () =>
        HttpResponse.json([
          session,
          { ...session, id: "other", dogId: "dog-2" },
        ]),
      ),
    );
    renderRoute();
    const label = await screen.findByText("Training sessions this week");
    await waitFor(() =>
      expect(within(label.parentElement!).getByText("1")).toBeInTheDocument(),
    );
  });
  it("shows the real dog's metadata and empty state", async () => {
    renderRoute();
    expect(
      await screen.findByRole("heading", { level: 1, name: "Mája" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Retriever ·/)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Mája has no disciplines yet" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("4.2 / 5")).not.toBeInTheDocument();
  });

  it("assigns only the selected goals and exercises from the two-step dialog", async () => {
    const saveSelection = vi.fn();
    server.use(
      http.put(selectionPath, async ({ request }) => {
        saveSelection(await request.json());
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
    const user = userEvent.setup();
    renderRoute();
    await user.click(
      await screen.findByRole("button", { name: "Assign discipline" }),
    );
    await user.click(
      await screen.findByRole("menuitem", { name: /Choose a discipline/ }),
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(
      await within(dialog).findByRole("radio", { name: "Obedience" }),
    );
    await user.click(within(dialog).getByRole("button", { name: "Continue" }));
    await user.click(
      await within(dialog).findByRole("checkbox", { name: "Recall" }),
    );
    await user.click(
      within(dialog).getByRole("checkbox", { name: "Recall from toy" }),
    );
    await user.click(
      within(dialog).getByRole("button", {
        name: "Assign goals: 1 · exercises: 1",
      }),
    );
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(saveSelection).toHaveBeenCalledExactlyOnceWith({
      goals: [{ goalId: "g1", exerciseIds: ["e1"] }],
    });
  });

  it("keeps the selection and displays an error when saving fails", async () => {
    const user = userEvent.setup();
    server.use(http.put(selectionPath, () => HttpResponse.error()));
    renderRoute();
    await user.click(
      await screen.findByRole("button", { name: "Assign discipline" }),
    );
    await user.click(
      await screen.findByRole("menuitem", { name: /Choose a discipline/ }),
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(
      await within(dialog).findByRole("radio", { name: "Obedience" }),
    );
    await user.click(within(dialog).getByRole("button", { name: "Continue" }));
    await user.click(
      await within(dialog).findByRole("checkbox", { name: "Stay" }),
    );
    await user.click(
      within(dialog).getByRole("button", {
        name: "Assign goals: 1 · exercises: 0",
      }),
    );
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Saving failed",
    );
    expect(
      within(dialog).getByRole("checkbox", { name: "Stay" }),
    ).toBeChecked();
  });

  it("moves a completed goal into the done section and preserves language navigation", async () => {
    const user = userEvent.setup();
    const success = vi.spyOn(toast, "success");
    const dog = {
      ...emptyDog,
      disciplines: [{ ...summary, completedGoalCount: 0 }],
    };
    let status: GoalStatus = "in_progress";
    server.use(http.get(dogPath, () => HttpResponse.json(dog)));
    server.use(
      http.get(selectionPath, () =>
        HttpResponse.json({
          goals: [
            {
              goalId: "g1",
              status,
              exercises: [{ exerciseId: "e1", status: "in_progress" }],
            },
          ],
        }),
      ),
    );
    server.use(
      http.patch<never, { status: GoalStatus }>(
        goalPath,
        async ({ request }) => {
          ({ status } = await request.json());
          return HttpResponse.json({ goalId: "g1", status });
        },
      ),
    );
    renderRoute("/dogs/dog-1/disciplines/d1?lng=en");
    expect(
      await screen.findByRole("heading", { level: 1, name: "Obedience" }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("navigation", { name: "Breadcrumbs" })).getByRole(
        "link",
        { name: "Mája" },
      ),
    ).toHaveAttribute("href", "/dogs/dog-1?lng=en");
    await user.click(screen.getByRole("button", { name: "Mark as completed" }));
    expect(
      await screen.findByRole("button", { name: "Completed goals (1)" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Mark as completed" }),
    ).not.toBeInTheDocument();
    await waitFor(() =>
      expect(success).toHaveBeenCalledWith(
        "Goal completed",
        expect.objectContaining({
          description: "Recall is now among the completed goals.",
        }),
      ),
    );
  });
});

describe("goal status", () => {
  const goal = (
    status: GoalStatus,
    exercises: [string, ExerciseStatus][] = [],
  ) => ({
    status,
    exercises: exercises.map(([exerciseId, status]) => ({
      exerciseId,
      status,
    })),
  });
  const disciplinePath = "/dogs/dog-1/disciplines/d1?lng=en";
  const card = (name: string) => screen.getByRole("article", { name });
  async function menuItems(
    user: ReturnType<typeof userEvent.setup>,
    name: string,
  ) {
    await user.click(
      within(card(name)).getByRole("button", {
        name: `More actions for goal ${name}`,
      }),
    );
    const items = (await screen.findAllByRole("menuitem")).map(
      (item) => item.textContent,
    );
    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("menu")).not.toBeInTheDocument(),
    );
    return items;
  }
  afterEach(() => toast.clear());

  it("offers each goal status the other two and shows exercise statuses by icon and text", async () => {
    const user = userEvent.setup();
    server.use(
      http.get(disciplineDetailPath, () =>
        HttpResponse.json({
          ...discipline,
          goals: [
            ...discipline.goals,
            {
              id: "g3",
              name: "Heel",
              criterion: null,
              dogCount: 0,
              dogs: [],
              exercises: [],
            },
          ],
        }),
      ),
    );
    server.use(
      http.get(selectionPath, () =>
        HttpResponse.json({
          goals: [
            {
              goalId: "g1",
              ...goal("in_progress", [
                ["e1", "paused"],
                ["e2", "mastered"],
              ]),
            },
            { goalId: "g2", ...goal("paused") },
            { goalId: "g3", ...goal("completed") },
          ],
        }),
      ),
    );
    renderRoute(disciplinePath);
    expect(
      await screen.findByText(
        "Mája trains 1 of 3 goals in this discipline; 1 is paused.",
      ),
    ).toBeInTheDocument();
    expect(
      within(card("Recall")).getByText("2 exercises · 1 paused · 1 mastered"),
    ).toBeInTheDocument();
    expect(within(card("Recall")).getByText(/^Paused ·/)).toBeInTheDocument();
    expect(within(card("Recall")).getByText(/^Mastered ·/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Paused goals (1)" }),
    ).toBeInTheDocument();
    expect(within(card("Stay")).getByText("Paused")).toBeInTheDocument();
    expect(
      within(card("Stay")).queryByRole("button", { name: "Mark as completed" }),
    ).not.toBeInTheDocument();

    expect(await menuItems(user, "Recall")).toEqual([
      expect.stringMatching(/^Pause goal/),
      "Add exercise",
      expect.stringMatching(/^Unassign goal/),
    ]);
    expect(await menuItems(user, "Stay")).toEqual([
      expect.stringMatching(/^Return to in progress/),
      "Mark as completed",
      "Add exercise",
      expect.stringMatching(/^Unassign goal/),
    ]);
    expect(await menuItems(user, "Heel")).toEqual([
      expect.stringMatching(/^Return to in progress/),
      expect.stringMatching(/^Pause goal/),
      "Add exercise",
      expect.stringMatching(/^Unassign goal/),
    ]);
  });

  it("pauses a goal at once, confirms after saving and keeps its exercises' own status", async () => {
    const user = userEvent.setup();
    const success = vi.spyOn(toast, "success");
    let status: GoalStatus = "in_progress";
    server.use(
      http.get(selectionPath, () =>
        HttpResponse.json({
          goals: [
            {
              goalId: "g1",
              ...goal(status, [
                ["e1", "in_progress"],
                ["e2", "mastered"],
              ]),
            },
          ],
        }),
      ),
    );
    const response = Promise.withResolvers<void>();
    server.use(
      http.patch<never, { status: GoalStatus }>(
        goalPath,
        async ({ request }) => {
          const body = await request.json();
          await response.promise;
          status = body.status;
          return HttpResponse.json({ goalId: "g1", status });
        },
      ),
    );
    renderRoute(disciplinePath);
    await user.click(
      await screen.findByRole("button", {
        name: "More actions for goal Recall",
      }),
    );
    await user.click(
      await screen.findByRole("menuitem", { name: /^Pause goal/ }),
    );
    // Shown before the server answers, but not confirmed yet.
    expect(
      await screen.findByRole("button", { name: "Paused goals (1)" }),
    ).toBeInTheDocument();
    expect(success).not.toHaveBeenCalled();
    // The paused goal shows its exercise in progress as paused; the mastered
    // one keeps its own status.
    expect(within(card("Recall")).getByText(/^Paused ·/)).toBeInTheDocument();
    expect(within(card("Recall")).getByText(/^Mastered ·/)).toBeInTheDocument();
    // No second change can start while this one is saving.
    const menu = screen.getByRole("button", {
      name: "More actions for goal Recall",
    });
    expect(menu).toBeDisabled();
    response.resolve();
    await waitFor(() =>
      expect(success).toHaveBeenCalledWith("Goal paused", {
        description: "Recall won't be offered when scheduling.",
      }),
    );
    await waitFor(() => expect(menu).toBeEnabled());
    expect(
      screen.getByRole("button", { name: "Paused goals (1)" }),
    ).toBeInTheDocument();
  });

  it("restores the saved status and offers a retry when saving fails", async () => {
    const user = userEvent.setup();
    const danger = vi.spyOn(toast, "danger");
    const success = vi.spyOn(toast, "success");
    let status: GoalStatus = "in_progress";
    server.use(
      http.get(selectionPath, () =>
        HttpResponse.json({
          goals: [{ goalId: "g1", ...goal(status, [["e1", "in_progress"]]) }],
        }),
      ),
    );
    server.use(
      http.patch(goalPath, () => HttpResponse.error(), { once: true }),
      http.patch<never, { status: GoalStatus }>(
        goalPath,
        async ({ request }) => {
          ({ status } = await request.json());
          return HttpResponse.json({ goalId: "g1", status });
        },
      ),
    );
    renderRoute(disciplinePath);
    await user.click(
      await screen.findByRole("button", { name: "Mark as completed" }),
    );
    await waitFor(() =>
      expect(danger).toHaveBeenCalledWith(
        "Could not save the status.",
        expect.objectContaining({ timeout: 0 }),
      ),
    );
    // Nothing unsaved is shown as saved.
    expect(
      screen.queryByRole("button", { name: "Completed goals (1)" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Mark as completed" }),
    ).toBeInTheDocument();
    const retry = danger.mock.calls[0]![1]!.actionProps!;
    expect(retry.children).toBe("Try again");
    retry.onPress?.({} as never);
    expect(
      await screen.findByRole("button", { name: "Completed goals (1)" }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(success).toHaveBeenCalledWith(
        "Goal completed",
        expect.objectContaining({
          description: "Recall is now among the completed goals.",
        }),
      ),
    );
  });

  it("offers creating a goal without status controls when the dog has no goals", async () => {
    server.use(
      http.get(disciplineDetailPath, () =>
        HttpResponse.json({ ...discipline, goals: [] }),
      ),
    );
    renderRoute(disciplinePath);
    expect(
      await screen.findByText(
        "No goals in progress yet. Add a goal or assign one from the library.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Add goal" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^More actions for goal/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Mark as completed" }),
    ).not.toBeInTheDocument();
  });
});
