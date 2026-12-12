import { toast } from "@heroui/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createStore, Provider } from "jotai";
import { HTTPError } from "ky";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
  DisciplineDetail,
  DisciplineSummary,
} from "@/entities/discipline/api/disciplinesQueryOptions";
import { disciplineQueryOptions } from "@/entities/discipline/api/disciplinesQueryOptions";
import { ThemeController } from "@/hooks/useTheme";
import i18n from "@/i18n";
import { api } from "@/lib/api-client";
import { routeTree } from "@/routeTree.gen";
import { createPlusSubscription } from "@/test/fixtures/subscription";

const state = vi.hoisted(() => ({
  responses: new Map<string, () => unknown>(),
  post: vi.fn<(path: string, options: unknown) => unknown>(),
  put: vi.fn<(path: string, options: unknown) => unknown>(),
  delete: vi.fn<(path: string) => unknown>(),
}));

vi.mock("@/lib/api-client", async () => {
  const { HTTPError } = await import("ky");
  const respond = (path: string) => ({
    json: async () => {
      const response = state.responses.get(path);
      if (!response) throw new Error(`Unexpected GET ${path}`);
      return response();
    },
  });
  return {
    HTTPError,
    api: {
      get: vi.fn(respond),
      post: vi.fn((path: string, options: unknown) => ({
        json: async () => state.post(path, options),
      })),
      put: vi.fn(async (path: string, options: unknown) =>
        state.put(path, options),
      ),
      // Like the API, a PATCH answers with the saved row.
      patch: vi.fn((path: string) => ({
        json: async () => ({ id: path.split("/").pop() }),
      })),
      delete: vi.fn(async (path: string) => state.delete(path)),
    },
  };
});

vi.mock("@/features/auth/lib/auth-client", () => ({
  authClient: {
    getSession: vi.fn(async () => ({
      data: {
        user: {
          id: "user-1",
          name: "Test User",
          email: "test@example.com",
          emailVerified: true,
        },
      },
      error: null,
    })),
  },
}));

const catalogDiscipline = (key: string, name: string) => ({
  key,
  shortName: name,
  name,
  description: `${name} step by step.`,
  goals: [{ name: "First goal", exercises: [{ name: "A" }, { name: "B" }] }],
});
const catalog = {
  categories: [
    {
      key: "everyday",
      name: "Everyday life",
      description: "Manners at home and outside.",
      disciplines: [catalogDiscipline("recall", "Reliable recall")],
    },
    {
      key: "obedience-sports",
      name: "Obedience sports",
      description: "Exams and competitions.",
      disciplines: [catalogDiscipline("obedience", "Obedience")],
    },
  ],
};
const poslusnost: DisciplineSummary = {
  id: "d1",
  name: "Poslušnost",
  description: "Základní povely a sebekontrola.",
  category: "obedience-sports",
  catalogKey: "obedience",
  goalCount: 3,
  exerciseCount: 7,
  dogs: [
    { id: "dog-1", name: "Terminátor" },
    { id: "dog-2", name: "Mája" },
  ],
};
const agility: DisciplineSummary = {
  id: "d2",
  name: "Agility",
  description: null,
  category: null,
  catalogKey: null,
  goalCount: 0,
  exerciseCount: 0,
  dogs: [],
};
const poslusnostDetail: DisciplineDetail = {
  id: "d1",
  name: "Poslušnost",
  description: "Základní povely a sebekontrola.",
  category: "obedience-sports",
  catalogKey: "obedience",
  goals: [
    {
      id: "g1",
      name: "Spolehlivé přivolání",
      criterion: "9 z 10 pokusů.",
      exercises: [
        {
          id: "e1",
          name: "Přivolání z 5 metrů",
          procedure: "10 opakování",
          dogCount: 2,
        },
      ],
      dogs: [
        { id: "dog-1", name: "Terminátor" },
        { id: "dog-2", name: "Mája" },
      ],
      dogCount: 2,
    },
    {
      id: "g2",
      name: "Chůze u nohy",
      criterion: null,
      exercises: [],
      dogs: [],
      dogCount: 0,
    },
  ],
  dogCount: 1,
  dogs: [
    {
      id: "dog-1",
      name: "Terminátor",
      goalCount: 1,
      completedGoalCount: 1,
      exerciseCount: 1,
    },
  ],
};

function renderRoute(path: string, cached?: DisciplineDetail) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  if (cached) {
    queryClient.setQueryData(
      disciplineQueryOptions("user-1", cached.id).queryKey,
      cached,
    );
  }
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

describe("disciplines", () => {
  afterEach(() => vi.restoreAllMocks());

  beforeEach(() => {
    vi.clearAllMocks();
    toast.clear();
    state.responses = new Map<string, () => unknown>([
      ["users/me/subscription", () => createPlusSubscription()],
      ["dogs", () => []],
      ["disciplines", () => [poslusnost, agility]],
      ["disciplines/d1", () => poslusnostDetail],
      ["catalog", () => catalog],
    ]);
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

  it("lists every discipline by area, all collapsed at first", async () => {
    const user = userEvent.setup();
    renderRoute("/disciplines?lng=en");

    const obedience = await screen.findByRole("button", {
      name: /^Obedience sports/,
    });
    expect(obedience).toHaveAttribute("aria-expanded", "false");
    expect(within(obedience).getByText("training 1 of 1")).toBeInTheDocument();
    await user.click(obedience);
    const card = screen.getByRole("link", { name: /Poslušnost/ });
    expect(card).toHaveAttribute("href", "/disciplines/d1?lng=en");
    expect(screen.getByText("3 goals")).toBeInTheDocument();
    expect(screen.getByText("7 exercises")).toBeInTheDocument();
    expect(screen.getByText("Terminátor")).toBeInTheDocument();
    expect(screen.getByText("Mája")).toBeInTheDocument();
    // Ready-made and the handler's own areas start collapsed.
    const everyday = screen.getByRole("button", { name: /^Everyday life/ });
    expect(everyday).toHaveAttribute("aria-expanded", "false");
    expect(within(everyday).getByText("1 discipline")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: /^Your own disciplines/ }),
    );
    const empty = await screen.findByRole("link", { name: /Agility/ });
    expect(empty).toHaveAttribute("href", "/disciplines/d2?lng=en");
    expect(screen.getByText("The discipline is empty")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Disciplines" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("uses Czech plural forms on the card", async () => {
    state.responses.set("disciplines", () => [
      { ...poslusnost, goalCount: 5, exerciseCount: 1 },
    ]);
    await i18n.changeLanguage("cs");
    try {
      renderRoute("/disciplines?lng=cs");

      expect(await screen.findByText("5 cílů")).toBeInTheDocument();
      expect(screen.getByText("1 cvičení")).toBeInTheDocument();
      expect(screen.getByText("trénujete 1 z 1")).toBeInTheDocument();
    } finally {
      await i18n.changeLanguage("en");
    }
  });

  it("offers the ready-made disciplines before the handler has any", async () => {
    state.responses.set("disciplines", () => []);
    renderRoute("/disciplines?lng=en");

    expect(
      await screen.findByRole("button", { name: /^Everyday life/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /^Obedience sports/ }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^Your own disciplines/ }),
    ).not.toBeInTheDocument();
  });

  it("copies a ready-made discipline silently when it is opened", async () => {
    const user = userEvent.setup();
    state.post.mockResolvedValue({ id: "d1", created: true });
    const router = renderRoute("/disciplines?lng=en");

    await user.click(
      await screen.findByRole("button", { name: /^Everyday life/ }),
    );
    await user.click(screen.getByRole("button", { name: "Reliable recall" }));

    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/disciplines/d1"),
    );
    expect(state.post).toHaveBeenCalledWith("catalog/recall/copy", {
      json: { lng: "en" },
    });
  });

  it("reports a failed copy and stays on the page", async () => {
    const user = userEvent.setup();
    state.post.mockRejectedValue(new Error("offline"));
    const router = renderRoute("/disciplines?lng=en");

    await user.click(
      await screen.findByRole("button", { name: /^Everyday life/ }),
    );
    await user.click(screen.getByRole("button", { name: "Reliable recall" }));

    expect(
      await screen.findByText(
        "The discipline couldn't be opened. Please try again.",
      ),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/disciplines");
  });

  it("adds a discipline to a dog that doesn't train it yet", async () => {
    const user = userEvent.setup();
    state.responses.set("dogs", () => [
      { id: "dog-1", name: "Terminátor" },
      { id: "dog-2", name: "Mája" },
      { id: "dog-3", name: "Rex" },
    ]);
    state.post.mockResolvedValue({ id: "d9", created: true });
    renderRoute("/disciplines?lng=en");

    // Both dogs of Poslušnost train it: only Rex is left, so no picker.
    await user.click(
      await screen.findByRole("button", { name: /^Obedience sports/ }),
    );
    expect(
      screen.getByRole("button", { name: "Add Poslušnost to a dog" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^Everyday life/ }));
    await user.click(
      screen.getByRole("button", { name: "Add Reliable recall to a dog" }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText("Who will train Reliable recall?"),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole("radio", { name: "Rex" }));
    await user.click(within(dialog).getByRole("button", { name: "Continue" }));

    await waitFor(() =>
      expect(state.post).toHaveBeenCalledWith("catalog/recall/copy", {
        json: { lng: "en" },
      }),
    );
  });

  it("validates, creates a discipline and opens its detail", async () => {
    const user = userEvent.setup();
    state.post.mockResolvedValue({ id: "d1" });
    const router = renderRoute("/disciplines?lng=en");

    await user.click(
      await screen.findByRole("button", { name: "New discipline" }),
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("button", { name: "Create discipline" }),
    );
    expect(await within(dialog).findByText("Enter a name")).toBeInTheDocument();
    expect(state.post).not.toHaveBeenCalled();

    await user.type(
      within(dialog).getByRole("textbox", { name: /Name/ }),
      "  Agility ",
    );
    await user.type(
      within(dialog).getByRole("textbox", { name: "Description" }),
      "Obstacles",
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Create discipline" }),
    );

    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/disciplines/d1"),
    );
    expect(state.post).toHaveBeenCalledWith("disciplines", {
      json: { name: "Agility", description: "Obstacles", category: null },
    });
    expect(router.state.location.search.lng).toBe("en");
    expect(
      await screen.findByRole("heading", { level: 1, name: "Poslušnost" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText("Discipline Agility was created"),
    ).toBeInTheDocument();
  });

  it("deletes a discipline, returns to the list and confirms it", async () => {
    const user = userEvent.setup();
    state.delete.mockResolvedValue(undefined);
    const router = renderRoute("/disciplines/d1?lng=en");

    await user.click(
      await screen.findByRole("button", { name: "More discipline actions" }),
    );
    await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText(/1 dog loses it\./)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));

    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/disciplines"),
    );
    expect(state.delete).toHaveBeenCalledWith("disciplines/d1");
    expect(
      await screen.findByText("Discipline Poslušnost was deleted"),
    ).toBeInTheDocument();
  });

  it("shows goals, exercises and dog progress on the detail", async () => {
    renderRoute("/disciplines/d1?lng=en");

    const goal = await screen.findByRole("article", {
      name: "Spolehlivé přivolání",
    });
    expect(within(goal).getByText("Přivolání z 5 metrů")).toBeInTheDocument();
    expect(screen.getByText("2 goals · 1 exercise")).toBeInTheDocument();
    const emptyGoal = screen.getByRole("article", { name: "Chůze u nohy" });
    expect(
      within(emptyGoal).getByText("This goal has no exercises."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("1 of 2 goals · 1 of 1 exercise"),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Assign to dog" })).toBeEnabled();
  });

  it("shows dog progress with Czech prepositions", async () => {
    await i18n.changeLanguage("cs");
    try {
      renderRoute("/disciplines/d1?lng=cs");

      expect(
        await screen.findByText("1 ze 2 cílů · 1 z 1 cvičení"),
      ).toBeInTheDocument();
    } finally {
      await i18n.changeLanguage("en");
    }
  });

  it.each([
    ["without goals", []],
    ["whose goals have no exercises", [poslusnostDetail.goals[1]]],
  ])("can't assign a discipline %s", async (_, goals) => {
    state.responses.set("disciplines/d1", () => ({
      ...poslusnostDetail,
      goals,
      dogs: [],
    }));
    renderRoute("/disciplines/d1?lng=en");

    expect(
      await screen.findByRole("button", { name: "Assign to dog" }),
    ).toBeDisabled();
  });

  it("assigns picked goals and exercises to a dog", async () => {
    const user = userEvent.setup();
    state.responses.set("dogs", () => [
      { id: "dog-1", name: "Terminátor" },
      { id: "dog-3", name: "Degustátor", breed: "Border kolie" },
    ]);
    state.put.mockResolvedValue(undefined);
    const router = renderRoute("/disciplines/d1?lng=en");

    await user.click(
      await screen.findByRole("button", { name: "Assign to dog" }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Step 1 of 2 · Dog")).toBeInTheDocument();
    // Terminátor already trains the discipline, so only Degustátor is offered.
    expect(
      within(dialog).queryByRole("radio", { name: /Terminátor/ }),
    ).not.toBeInTheDocument();
    expect(
      within(dialog).getByRole("radio", { name: /Degustátor/ }),
    ).toBeChecked();
    expect(within(dialog).getByText("Border kolie")).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        "If you can't see a dog here, it already trains this discipline.",
      ),
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Continue" }));

    expect(
      within(dialog).getByText("Step 2 of 2 · Goals and exercises"),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText("1 of 1 exercise selected"),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("checkbox", { name: "Přivolání z 5 metrů" }),
    ).toBeChecked();
    // A goal without exercises can't be trained, so it can't be picked.
    const emptyGoal = within(dialog).getByRole("checkbox", {
      name: "Chůze u nohy",
    });
    expect(emptyGoal).toBeDisabled();
    expect(emptyGoal).not.toBeChecked();
    expect(
      within(dialog).getByText("This goal has no exercises yet."),
    ).toBeInTheDocument();
    await user.click(
      within(dialog).getByRole("button", {
        name: "Assign 1 goal · 1 exercise",
      }),
    );

    await waitFor(() =>
      expect(state.put).toHaveBeenCalledWith(
        "dogs/dog-3/disciplines/d1/selection",
        { json: { goals: [{ goalId: "g1", exerciseIds: ["e1"] }] } },
      ),
    );
    expect(
      await screen.findByText("Discipline Poslušnost assigned to Degustátor"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Added 1 goal and 1 exercise."),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );

    await user.click(screen.getByRole("button", { name: "Go to dog" }));
    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/dogs/dog-3"),
    );
  });

  it("asks for at least one goal before assigning", async () => {
    const user = userEvent.setup();
    state.responses.set("dogs", () => [{ id: "dog-3", name: "Degustátor" }]);
    renderRoute("/disciplines/d1?lng=en");

    await user.click(
      await screen.findByRole("button", { name: "Assign to dog" }),
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Continue" }));
    // Unpicking a goal's last exercise unpicks the goal too.
    await user.click(
      within(dialog).getByRole("checkbox", { name: "Přivolání z 5 metrů" }),
    );
    expect(
      within(dialog).getByRole("checkbox", { name: "Spolehlivé přivolání" }),
    ).not.toBeChecked();
    expect(
      within(dialog).queryByRole("checkbox", { name: "Přivolání z 5 metrů" }),
    ).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Assign" }));

    expect(
      within(dialog).getByText("Choose at least one goal."),
    ).toBeInTheDocument();
    expect(state.put).not.toHaveBeenCalled();
  });

  it("removes the discipline from a dog after confirmation", async () => {
    const user = userEvent.setup();
    state.put.mockResolvedValue(undefined);
    renderRoute("/disciplines/d1?lng=en");

    await user.click(
      await screen.findByRole("button", {
        name: "More actions for dog Terminátor",
      }),
    );
    await user.click(
      await screen.findByRole("menuitem", { name: "Remove discipline" }),
    );
    const dialog = await screen.findByRole("alertdialog");
    expect(
      within(dialog).getByText("Remove Poslušnost from Terminátor?"),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Remove" }));

    await waitFor(() =>
      expect(state.put).toHaveBeenCalledWith(
        "dogs/dog-1/disciplines/d1/selection",
        { json: { goals: [] } },
      ),
    );
    expect(
      await screen.findByText("Discipline Poslušnost removed from Terminátor"),
    ).toBeInTheDocument();
    // The toast is an alertdialog too, so look for the confirmation by name.
    await waitFor(() =>
      expect(
        screen.queryByRole("alertdialog", {
          name: "Remove Poslušnost from Terminátor?",
        }),
      ).not.toBeInTheDocument(),
    );
  });

  it("names the dogs that have the goal when adding an exercise", async () => {
    const user = userEvent.setup();
    renderRoute("/disciplines/d1?lng=en");

    const goal = await screen.findByRole("article", {
      name: "Spolehlivé přivolání",
    });
    await user.click(
      within(goal).getByRole("button", { name: "Add exercise" }),
    );

    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText(
        "Terminátor and Mája have the goal Spolehlivé přivolání. You'll find the new exercise among their unassigned ones.",
      ),
    ).toBeInTheDocument();
  });

  it("confirms deleting an exercise and warns about affected dogs", async () => {
    const user = userEvent.setup();
    state.delete.mockResolvedValue(undefined);
    renderRoute("/disciplines/d1?lng=en");

    await user.click(
      await screen.findByRole("button", {
        name: "More actions for exercise Přivolání z 5 metrů",
      }),
    );
    await user.click(await screen.findByRole("menuitem", { name: "Delete" }));

    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText(/2 dogs lose it\./)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));

    await waitFor(() =>
      expect(state.delete).toHaveBeenCalledWith("exercises/e1"),
    );
    await waitFor(() =>
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
    );
  });

  const openExerciseAction = async (
    user: ReturnType<typeof userEvent.setup>,
    action: "Delete" | "Edit",
  ) => {
    await user.click(
      await screen.findByRole("button", {
        name: "More actions for exercise Přivolání z 5 metrů",
      }),
    );
    await user.click(await screen.findByRole("menuitem", { name: action }));
  };

  it("removes a deleted exercise without waiting for the refetch", async () => {
    const user = userEvent.setup();
    state.delete.mockImplementation(() => {
      state.responses.set("disciplines/d1", () => new Promise(() => {}));
    });
    renderRoute("/disciplines/d1?lng=en");

    await openExerciseAction(user, "Delete");
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));

    await waitFor(() =>
      expect(screen.queryByText("Přivolání z 5 metrů")).not.toBeInTheDocument(),
    );
    expect(screen.getByText("Spolehlivé přivolání")).toBeInTheDocument();
  });

  it("keeps the exercise when deleting it fails", async () => {
    const user = userEvent.setup();
    state.delete.mockRejectedValue(new Error("offline"));
    renderRoute("/disciplines/d1?lng=en");

    await openExerciseAction(user, "Delete");
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(state.delete).toHaveBeenCalled());
    expect(await screen.findByRole("alertdialog")).toBeInTheDocument();
    expect(screen.getByText("Přivolání z 5 metrů")).toBeInTheDocument();
  });

  it("shows an edited exercise without waiting for the refetch", async () => {
    const user = userEvent.setup();
    renderRoute("/disciplines/d1?lng=en");

    await openExerciseAction(user, "Edit");
    const dialog = await screen.findByRole("dialog");
    state.responses.set("disciplines/d1", () => new Promise(() => {}));
    const [name] = within(dialog).getAllByRole("textbox");
    await user.clear(name!);
    await user.type(name!, "Přivolání z 10 metrů");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Přivolání z 10 metrů")).toBeInTheDocument();
  });

  it("doesn't refetch a cached detail when its link is preloaded", async () => {
    const router = renderRoute("/disciplines?lng=en", poslusnostDetail);
    await screen.findByRole("button", { name: /^Obedience sports/ });
    vi.mocked(api.get).mockClear();

    await router.preloadRoute({
      to: "/disciplines/$disciplineId",
      params: { disciplineId: "d1" },
    });

    expect(vi.mocked(api.get).mock.calls.map(([path]) => path)).not.toContain(
      "disciplines/d1",
    );
  });

  it("shows a created exercise without waiting for the refetch", async () => {
    const user = userEvent.setup();
    state.post.mockResolvedValue({ id: "e2" });
    renderRoute("/disciplines/d1?lng=en");

    const goal = await screen.findByRole("article", {
      name: "Spolehlivé přivolání",
    });
    await user.click(
      within(goal).getByRole("button", { name: "Add exercise" }),
    );
    const dialog = await screen.findByRole("dialog");
    state.responses.set("disciplines/d1", () => new Promise(() => {}));
    const [name] = within(dialog).getAllByRole("textbox");
    await user.type(name!, "Přivolání z 20 metrů");
    await user.click(
      within(dialog).getByRole("button", { name: "Add exercise" }),
    );

    expect(await screen.findByText("Přivolání z 20 metrů")).toBeInTheDocument();
  });

  describe("exercise order", () => {
    const threeExercises: DisciplineDetail = {
      ...poslusnostDetail,
      goals: [
        {
          ...poslusnostDetail.goals[0]!,
          exercises: ["Z 5 metrů", "Z 10 metrů", "Od hračky"].map(
            (name, index) => ({
              id: `e${index + 1}`,
              name,
              procedure: null,
              dogCount: 0,
            }),
          ),
        },
      ],
    };
    const goalExercises = () =>
      screen.getByRole("grid", {
        name: "Exercises of goal Spolehlivé přivolání",
      });
    const rowNames = () =>
      within(goalExercises())
        .getAllByRole("row")
        .map((row) => row.getAttribute("aria-label") ?? row.textContent);

    // Moves a row two drop positions down (the first of three ends last).
    // React Aria's keyboard drag: Enter on the handle lifts the row, arrows
    // walk the drop positions, Enter drops.
    async function moveTwoDown(
      user: ReturnType<typeof userEvent.setup>,
      name = "Z 5 metrů",
    ) {
      await screen.findByText(name);
      const handle = screen.getByRole("button", {
        name: `Move exercise ${name}`,
      });
      act(() => handle.focus());
      await user.keyboard("{Enter}");
      await user.keyboard("{ArrowDown}{ArrowDown}");
      await user.keyboard("{Enter}");
    }

    // Like the API: a saved order comes back on the next fetch.
    const saveOrder = async (_path: string, options: unknown) => {
      const { exerciseIds } = (options as { json: { exerciseIds: string[] } })
        .json;
      const [goal] = threeExercises.goals;
      const saved = {
        ...threeExercises,
        goals: [
          {
            ...goal!,
            exercises: exerciseIds.map((id) =>
              goal!.exercises.find((exercise) => exercise.id === id)!,
            ),
          },
        ],
      };
      state.responses.set("disciplines/d1", () => saved);
    };

    beforeEach(() => {
      state.responses.set("disciplines/d1", () => threeExercises);
    });

    it("doesn't offer reordering a single exercise", async () => {
      state.responses.set("disciplines/d1", () => poslusnostDetail);
      renderRoute("/disciplines/d1?lng=en");

      await screen.findByText("Přivolání z 5 metrů");
      expect(
        screen.queryByRole("button", { name: /Move exercise/ }),
      ).not.toBeInTheDocument();
    });

    it("moves an exercise from the keyboard and saves the order", async () => {
      const user = userEvent.setup();
      state.put.mockImplementation(saveOrder);
      renderRoute("/disciplines/d1?lng=en");

      await moveTwoDown(user);

      await waitFor(() =>
        expect(state.put).toHaveBeenCalledWith("goals/g1/exercise-order", {
          json: { exerciseIds: ["e2", "e3", "e1"] },
        }),
      );
      await waitFor(() =>
        expect(rowNames()).toEqual(["Z 10 metrů", "Od hračky", "Z 5 metrů"]),
      );
    });

    it("shows the new order while saving it and holds further moves", async () => {
      const user = userEvent.setup();
      state.put.mockReturnValue(new Promise(() => {}));
      renderRoute("/disciplines/d1?lng=en");

      await moveTwoDown(user);

      await waitFor(() =>
        expect(rowNames()).toEqual(["Z 10 metrů", "Od hračky", "Z 5 metrů"]),
      );

      // A second drag would race the first save; the handles wait for it.
      await moveTwoDown(user, "Z 10 metrů");
      expect(state.put).toHaveBeenCalledTimes(1);
    });

    it("restores the order and offers a retry when saving fails", async () => {
      const user = userEvent.setup();
      state.put.mockRejectedValueOnce(new Error("offline"));
      renderRoute("/disciplines/d1?lng=en");

      await moveTwoDown(user);

      expect(
        await screen.findByText("The exercise order couldn't be saved."),
      ).toBeInTheDocument();
      expect(rowNames()).toEqual(["Z 5 metrů", "Z 10 metrů", "Od hračky"]);

      state.put.mockImplementation(saveOrder);
      await user.click(screen.getByRole("button", { name: "Try again" }));

      await waitFor(() => expect(state.put).toHaveBeenCalledTimes(2));
      expect(state.put).toHaveBeenLastCalledWith("goals/g1/exercise-order", {
        json: { exerciseIds: ["e2", "e3", "e1"] },
      });
      await waitFor(() =>
        expect(
          screen.queryByText("The exercise order couldn't be saved."),
        ).not.toBeInTheDocument(),
      );
      await waitFor(() =>
        expect(rowNames()).toEqual(["Z 10 metrů", "Od hračky", "Z 5 metrů"]),
      );
    });

    it("asks to reorder again when the exercises changed elsewhere", async () => {
      const user = userEvent.setup();
      state.put.mockRejectedValueOnce(
        new HTTPError(
          new Response(null, { status: 409 }),
          new Request("http://localhost/api/goals/g1/exercise-order"),
          {} as never,
        ),
      );
      renderRoute("/disciplines/d1?lng=en");

      await moveTwoDown(user);

      expect(
        await screen.findByText(
          "The exercises changed in the meantime. Please reorder them again.",
        ),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Try again" }),
      ).not.toBeInTheDocument();
    });
  });

  it("opens the detail on a slow connection without waiting for the data", async () => {
    state.responses.set("disciplines/d1", () => new Promise(() => {}));
    renderRoute("/disciplines/d1?lng=en");

    expect(
      await screen.findByRole("link", { name: "Disciplines" }),
    ).toHaveAttribute("aria-current", "page");
  });

  it("shows a cached detail at once and revalidates it", async () => {
    state.responses.set("disciplines/d1", () => new Promise(() => {}));
    renderRoute("/disciplines/d1?lng=en", poslusnostDetail);

    expect(await screen.findByText("Spolehlivé přivolání")).toBeInTheDocument();
    expect(vi.mocked(api.get).mock.calls.map(([path]) => path)).toContain(
      "disciplines/d1",
    );
  });

  it("reports a discipline that does not exist", async () => {
    state.responses.set("disciplines/missing", () => {
      throw new HTTPError(
        new Response(null, { status: 404 }),
        new Request("http://localhost/api/disciplines/missing"),
        {} as never,
      );
    });
    renderRoute("/disciplines/missing?lng=en");

    expect(
      await screen.findByText("The discipline doesn't exist or was deleted."),
    ).toBeInTheDocument();
    expect(vi.mocked(api.get)).toHaveBeenCalledWith(
      "disciplines/missing",
      expect.anything(),
    );
  });
});
