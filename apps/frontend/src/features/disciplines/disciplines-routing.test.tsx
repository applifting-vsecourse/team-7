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
import { delay, http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ZodError, type z } from "zod";

import type { CatalogCategory } from "@/entities/catalog/api/catalogQueryOptions";
import type {
  DisciplineDetail,
  DisciplineSummary,
} from "@/entities/discipline/api/disciplinesQueryOptions";
import { disciplineQueryOptions } from "@/entities/discipline/api/disciplinesQueryOptions";
import type { dogSchema } from "@/entities/dog/api/dogsQueryOptions";
import { ThemeController } from "@/hooks/useTheme";
import i18n from "@/i18n";
import { routeTree } from "@/routeTree.gen";
import { endpoint } from "@/test/endpoint";
import { createOnboarding } from "@/test/fixtures/onboarding";
import { createPlusSubscription } from "@/test/fixtures/subscription";
import { server } from "@/test/msw";

const disciplinePath = endpoint("disciplines/d1");
const disciplinesPath = endpoint("disciplines");
const exercisePath = endpoint("exercises/e1");
const recallCopyPath = endpoint("catalog/recall/copy");
const exerciseOrderPath = endpoint("goals/g1/exercise-order");
const exerciseCreatePath = endpoint("goals/g1/exercises");
const selectionPath = endpoint(
  "dogs/:dogId/disciplines/:disciplineId/selection",
);
const observePost = vi.fn<(body: unknown) => void>();
const observeSelection =
  vi.fn<(dogId: string, disciplineId: string, body: unknown) => void>();
const observeOrder = vi.fn<(body: unknown) => void>();
let dogs: z.input<typeof dogSchema>[];
let detail: DisciplineDetail;
let disciplines: DisciplineSummary[];

function hangDetail() {
  server.use(
    http.get(disciplinePath, async () => {
      await delay("infinite");
      return HttpResponse.json(detail);
    }),
  );
}

function mockCopy(id: string) {
  server.use(
    http.post(recallCopyPath, async ({ request }) => {
      observePost(await request.json());
      return HttpResponse.json({ id, created: true }, { status: 201 });
    }),
  );
}

function mockSelection() {
  server.use(
    http.put(selectionPath, async ({ params, request }) => {
      observeSelection(
        String(params.dogId),
        String(params.disciplineId),
        await request.json(),
      );
      return new HttpResponse(null, { status: 204 });
    }),
  );
}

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
const catalog: { categories: CatalogCategory[] } = {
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
    dogs = [];
    detail = poslusnostDetail;
    disciplines = [poslusnost, agility];
    server.use(
      http.get(endpoint("users/me/subscription"), () =>
        HttpResponse.json(createPlusSubscription()),
      ),
      http.get(endpoint("onboarding"), () =>
        HttpResponse.json(createOnboarding({ status: "completed" })),
      ),
      http.get(endpoint("dogs"), () => HttpResponse.json(dogs)),
      http.get(endpoint("dogs/archived"), () => HttpResponse.json([])),
      http.get(endpoint("dogs/dog-3"), () => {
        const dog = dogs.find(({ id }) => id === "dog-3");
        return dog
          ? HttpResponse.json({
              breed: null,
              birthDate: null,
              avatarVersion: null,
              archivedAt: null,
              disciplines: [],
              ...dog,
            })
          : HttpResponse.json({ message: "Dog not found" }, { status: 404 });
      }),
      http.get(disciplinesPath, () => HttpResponse.json(disciplines)),
      http.get(disciplinePath, () => HttpResponse.json(detail)),
      http.get(endpoint("catalog"), () => HttpResponse.json(catalog)),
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
    disciplines = [{ ...poslusnost, goalCount: 5, exerciseCount: 1 }];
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
    disciplines = [];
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
    mockCopy("d1");
    const router = renderRoute("/disciplines?lng=en");

    await user.click(
      await screen.findByRole("button", { name: /^Everyday life/ }),
    );
    await user.click(screen.getByRole("button", { name: "Reliable recall" }));

    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/disciplines/d1"),
    );
    expect(observePost).toHaveBeenCalledWith({ lng: "en" });
  });

  it("reports a failed copy and stays on the page", async () => {
    const user = userEvent.setup();
    server.use(http.post(recallCopyPath, () => HttpResponse.error()));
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
    dogs = [
      { id: "dog-1", name: "Terminátor" },
      { id: "dog-2", name: "Mája" },
      { id: "dog-3", name: "Rex" },
    ];
    mockCopy("d9");
    const copy: DisciplineDetail = {
      ...poslusnostDetail,
      id: "d9",
      name: "Reliable recall",
      category: "everyday",
      catalogKey: "recall",
    };
    server.use(
      http.get(endpoint("disciplines/d9"), () => HttpResponse.json(copy)),
    );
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

    expect(
      await screen.findByText("Choose the goals and exercises Rex will train."),
    ).toBeInTheDocument();
    expect(
      await within(screen.getByRole("dialog")).findByRole("heading", {
        name: "Reliable recall",
      }),
    ).toBeInTheDocument();
    expect(observePost).toHaveBeenCalledWith({ lng: "en" });
  });

  it("validates, creates a discipline and opens its detail", async () => {
    const user = userEvent.setup();
    server.use(
      http.post(disciplinesPath, async ({ request }) => {
        observePost(await request.json());
        detail = {
          ...poslusnostDetail,
          id: "new-discipline",
          name: "Agility",
          description: "Obstacles",
          goals: [],
          dogs: [],
          dogCount: 0,
        };
        return HttpResponse.json({ id: detail.id }, { status: 201 });
      }),
      http.get(endpoint("disciplines/new-discipline"), () =>
        HttpResponse.json(detail),
      ),
    );
    const router = renderRoute("/disciplines?lng=en");

    await user.click(
      await screen.findByRole("button", { name: "New discipline" }),
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("button", { name: "Create discipline" }),
    );
    expect(await within(dialog).findByText("Enter a name")).toBeInTheDocument();
    expect(observePost).not.toHaveBeenCalled();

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
      expect(router.state.location.pathname).toBe(
        "/disciplines/new-discipline",
      ),
    );
    expect(observePost).toHaveBeenCalledWith({
      name: "Agility",
      description: "Obstacles",
      category: null,
    });
    expect(router.state.location.search.lng).toBe("en");
    expect(
      await screen.findByRole("heading", { level: 1, name: "Agility" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText("Discipline Agility was created"),
    ).toBeInTheDocument();
  });

  it("deletes a discipline, returns to the list and confirms it", async () => {
    const user = userEvent.setup();
    server.use(
      http.delete(disciplinePath, () => {
        disciplines = [agility];
        return new HttpResponse(null, { status: 204 });
      }),
    );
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
    ["whose goals have no exercises", [poslusnostDetail.goals[1]!]],
  ])("can't assign a discipline %s", async (_, goals) => {
    detail = {
      ...poslusnostDetail,
      goals,
      dogs: [],
    };
    renderRoute("/disciplines/d1?lng=en");

    expect(
      await screen.findByRole("button", { name: "Assign to dog" }),
    ).toBeDisabled();
  });

  it("assigns picked goals and exercises to a dog", async () => {
    const user = userEvent.setup();
    dogs = [
      { id: "dog-1", name: "Terminátor" },
      { id: "dog-3", name: "Degustátor", breed: "Border kolie" },
    ];
    server.use(
      http.get(endpoint("events"), () => HttpResponse.json([])),
      http.get(endpoint("dogs/dog-3/share"), () =>
        HttpResponse.json({ share: null }),
      ),
    );
    mockSelection();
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

    expect(
      await screen.findByText("Discipline Poslušnost assigned to Degustátor"),
    ).toBeInTheDocument();
    expect(observeSelection).toHaveBeenCalledWith("dog-3", "d1", {
      goals: [{ goalId: "g1", exerciseIds: ["e1"] }],
    });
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
    dogs = [{ id: "dog-3", name: "Degustátor" }];
    mockSelection();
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
    expect(observeSelection).not.toHaveBeenCalled();
  });

  it("removes the discipline from a dog after confirmation", async () => {
    const user = userEvent.setup();
    mockSelection();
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

    expect(
      await screen.findByText("Discipline Poslušnost removed from Terminátor"),
    ).toBeInTheDocument();
    expect(observeSelection).toHaveBeenCalledWith("dog-1", "d1", { goals: [] });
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
    server.use(
      http.delete(exercisePath, () => {
        detail = {
          ...detail,
          goals: detail.goals.map((goal) => ({
            ...goal,
            exercises: goal.exercises.filter(({ id }) => id !== "e1"),
          })),
        };
        return new HttpResponse(null, { status: 204 });
      }),
    );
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
    server.use(
      http.delete(exercisePath, () => {
        hangDetail();
        return new HttpResponse(null, { status: 204 });
      }),
    );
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
    server.use(http.delete(exercisePath, () => HttpResponse.error()));
    renderRoute("/disciplines/d1?lng=en");

    await openExerciseAction(user, "Delete");
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));

    expect(
      await screen.findByText("Deleting failed. Please try again."),
    ).toBeInTheDocument();
    expect(await screen.findByRole("alertdialog")).toBeInTheDocument();
    expect(screen.getByText("Přivolání z 5 metrů")).toBeInTheDocument();
  });

  it("explains that an exercise with training history can't be deleted", async () => {
    const user = userEvent.setup();
    server.use(
      http.delete(exercisePath, () =>
        HttpResponse.json(
          { code: "hasHistory", message: "has history", statusCode: 409 },
          { status: 409 },
        ),
      ),
    );
    renderRoute("/disciplines/d1?lng=en");

    await openExerciseAction(user, "Delete");
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "This can't be deleted because it already has training history.",
    );
    expect(screen.getByText("Přivolání z 5 metrů")).toBeInTheDocument();
  });

  it("shows an edited exercise without waiting for the refetch", async () => {
    const user = userEvent.setup();
    server.use(http.patch(exercisePath, () => HttpResponse.json({ id: "e1" })));
    renderRoute("/disciplines/d1?lng=en");

    await openExerciseAction(user, "Edit");
    const dialog = await screen.findByRole("dialog");
    hangDetail();
    const [name] = within(dialog).getAllByRole("textbox");
    await user.clear(name!);
    await user.type(name!, "Přivolání z 10 metrů");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Přivolání z 10 metrů")).toBeInTheDocument();
  });

  it("doesn't refetch a cached detail when its link is preloaded", async () => {
    const refetchDetail = vi.fn();
    server.use(
      http.get(disciplinePath, () => {
        refetchDetail();
        return HttpResponse.json(detail);
      }),
    );
    const router = renderRoute("/disciplines?lng=en", poslusnostDetail);
    await screen.findByRole("button", { name: /^Obedience sports/ });

    await router.preloadRoute({
      to: "/disciplines/$disciplineId",
      params: { disciplineId: "d1" },
    });

    expect(refetchDetail).not.toHaveBeenCalled();
  });

  it("shows a created exercise without waiting for the refetch", async () => {
    const user = userEvent.setup();
    server.use(
      http.post(exerciseCreatePath, () =>
        HttpResponse.json({ id: "e2" }, { status: 201 }),
      ),
    );
    renderRoute("/disciplines/d1?lng=en");

    const goal = await screen.findByRole("article", {
      name: "Spolehlivé přivolání",
    });
    await user.click(
      within(goal).getByRole("button", { name: "Add exercise" }),
    );
    const dialog = await screen.findByRole("dialog");
    hangDetail();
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
    async function moveTwoDown(user: ReturnType<typeof userEvent.setup>) {
      const handle = await screen.findByRole("button", {
        name: "Move exercise Z 5 metrů",
      });
      act(() => handle.focus());
      await user.keyboard("{Enter}");
      // React Aria focuses the first drop target on the next animation frame.
      await waitFor(() => expect(handle).not.toHaveFocus());
      await user.keyboard("{ArrowDown}{ArrowDown}");
      await user.keyboard("{Enter}");
    }

    // Like the API: a saved order comes back on the next fetch.
    const saveOrder = http.put<never, { exerciseIds: string[] }>(
      exerciseOrderPath,
      async ({ request }) => {
        const body = await request.json();
        observeOrder(body);
        const { exerciseIds } = body;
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
        detail = saved;
        return new HttpResponse(null, { status: 204 });
      },
    );

    beforeEach(() => {
      detail = threeExercises;
    });

    it("doesn't offer reordering a single exercise", async () => {
      detail = poslusnostDetail;
      renderRoute("/disciplines/d1?lng=en");

      await screen.findByText("Přivolání z 5 metrů");
      expect(
        screen.queryByRole("button", { name: /Move exercise/ }),
      ).not.toBeInTheDocument();
    });

    it("moves an exercise from the keyboard and saves the order", async () => {
      const user = userEvent.setup();
      server.use(saveOrder);
      renderRoute("/disciplines/d1?lng=en");

      await moveTwoDown(user);

      await waitFor(() =>
        expect(rowNames()).toEqual(["Z 10 metrů", "Od hračky", "Z 5 metrů"]),
      );
      await waitFor(() =>
        expect(observeOrder).toHaveBeenCalledWith({
          exerciseIds: ["e2", "e3", "e1"],
        }),
      );
    });

    it("shows the new order while saving it and holds further moves", async () => {
      const user = userEvent.setup();
      server.use(
        http.put(exerciseOrderPath, async ({ request }) => {
          observeOrder(await request.json());
          await delay("infinite");
          return new HttpResponse(null, { status: 204 });
        }),
      );
      renderRoute("/disciplines/d1?lng=en");

      await moveTwoDown(user);

      await waitFor(() =>
        expect(rowNames()).toEqual(["Z 10 metrů", "Od hračky", "Z 5 metrů"]),
      );

      expect(
        screen.getByRole("button", { name: "Move exercise Z 10 metrů" }),
      ).toBeDisabled();
      expect(observeOrder).toHaveBeenCalledTimes(1);
    });

    it("restores the order and offers a retry when saving fails", async () => {
      const user = userEvent.setup();
      server.use(http.put(exerciseOrderPath, () => HttpResponse.error()));
      renderRoute("/disciplines/d1?lng=en");

      await moveTwoDown(user);

      expect(
        await screen.findByText("The exercise order couldn't be saved."),
      ).toBeInTheDocument();
      expect(rowNames()).toEqual(["Z 5 metrů", "Z 10 metrů", "Od hračky"]);

      server.use(saveOrder);
      await user.click(screen.getByRole("button", { name: "Try again" }));

      await waitFor(() =>
        expect(
          screen.queryByText("The exercise order couldn't be saved."),
        ).not.toBeInTheDocument(),
      );
      await waitFor(() =>
        expect(rowNames()).toEqual(["Z 10 metrů", "Od hračky", "Z 5 metrů"]),
      );
      expect(observeOrder).toHaveBeenLastCalledWith({
        exerciseIds: ["e2", "e3", "e1"],
      });
    });

    it("asks to reorder again when the exercises changed elsewhere", async () => {
      const user = userEvent.setup();
      server.use(
        http.put(exerciseOrderPath, () =>
          HttpResponse.json(
            { message: "The exercises changed" },
            { status: 409 },
          ),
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
    hangDetail();
    renderRoute("/disciplines/d1?lng=en");

    expect(
      await screen.findByRole("link", { name: "Disciplines" }),
    ).toHaveAttribute("aria-current", "page");
  });

  it("shows a cached detail at once and revalidates it", async () => {
    const refetchDetail = vi.fn();
    server.use(
      http.get(disciplinePath, async () => {
        refetchDetail();
        await delay("infinite");
        return HttpResponse.json(detail);
      }),
    );
    renderRoute("/disciplines/d1?lng=en", poslusnostDetail);

    expect(await screen.findByText("Spolehlivé přivolání")).toBeInTheDocument();
    await waitFor(() => expect(refetchDetail).toHaveBeenCalled());
  });

  it("reports a discipline that does not exist", async () => {
    server.use(
      http.get(endpoint("disciplines/missing"), () =>
        HttpResponse.json({ message: "Discipline not found" }, { status: 404 }),
      ),
    );
    renderRoute("/disciplines/missing?lng=en");

    expect(
      await screen.findByText("The discipline doesn't exist or was deleted."),
    ).toBeInTheDocument();
  });

  it("rejects malformed detail data before caching it", async () => {
    server.use(
      http.get(disciplinePath, () =>
        HttpResponse.json({ ...detail, goals: null }),
      ),
    );
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const query = disciplineQueryOptions("user-1", "d1");

    await expect(client.fetchQuery(query)).rejects.toBeInstanceOf(ZodError);
    expect(client.getQueryData(query.queryKey)).toBeUndefined();
  });
});
