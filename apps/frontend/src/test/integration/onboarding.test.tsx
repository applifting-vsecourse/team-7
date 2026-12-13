import { toast } from "@heroui/react";
import {
  QueryClient,
  QueryClientProvider,
  useQueryClient,
} from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createStore, Provider } from "jotai";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";

import { mobileSidebarOpenAtom } from "@/app/atoms/mobileSidebarOpenAtom";
import type { CatalogCategory } from "@/entities/catalog/api/catalogQueryOptions";
import type {
  DisciplineDetail,
  DisciplineSummary,
} from "@/entities/discipline/api/disciplinesQueryOptions";
import type { DogProfile } from "@/entities/dog/api/dogProfileQueryOptions";
import {
  onboardingQueryOptions,
  type Onboarding,
  type OnboardingPatch,
} from "@/entities/onboarding/api/onboardingQueryOptions";
import { endpoint } from "@/test/endpoint";
import { createOnboarding } from "@/test/fixtures/onboarding";
import { createPlusSubscription } from "@/test/fixtures/subscription";
import { server } from "@/test/msw";

import { AssignDisciplineDialog } from "@/features/dogs/components/AssignDisciplineDialog";
import { GettingStartedCard } from "@/features/onboarding/components/GettingStartedCard";
import { OnboardingTour } from "@/features/onboarding/components/OnboardingTour";
import { TourActionsProvider } from "@/features/onboarding/components/TourActionsProvider";
import { useTour } from "@/features/onboarding/hooks/useTour";

const state = vi.hoisted(() => ({
  pathname: "/overview",
  search: {} as Record<string, string>,
  navigate: vi.fn(),
}));

vi.mock("@/features/auth/hooks/useSession", () => ({
  useSession: () => ({ user: { id: "owner" } }),
}));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => state.navigate,
  useRouterState: ({
    select,
  }: {
    select: (s: {
      location: { pathname: string; search: Record<string, string> };
    }) => unknown;
  }) =>
    select({ location: { pathname: state.pathname, search: state.search } }),
}));
// New accounts start with an empty library; disciplines come from the catalog (#14).
const catalogDiscipline = (key: string, name: string) => ({
  key,
  shortName: name,
  name,
  description: `${name} step by step.`,
  goals: [
    { name: "Goal 1", exercises: [{ name: "A" }, { name: "B" }] },
    { name: "Goal 2", exercises: [{ name: "C" }] },
  ],
});
const catalog: { categories: CatalogCategory[] } = {
  categories: [
    {
      key: "everyday",
      name: "Everyday life",
      description: "Manners.",
      disciplines: [
        catalogDiscipline("recall", "Reliable recall"),
        catalogDiscipline("walking", "Loose-lead walking"),
      ],
    },
    {
      key: "scent",
      name: "Scent work",
      description: "Noses.",
      disciplines: [catalogDiscipline("nosework", "Nosework")],
    },
  ],
};
const recall: DisciplineDetail = {
  id: "recall",
  name: "Reliable recall",
  description: null,
  category: null,
  catalogKey: null,
  dogCount: 0,
  goals: [
    {
      id: "home",
      name: "Recall at home",
      criterion: null,
      dogCount: 0,
      exercises: [
        { id: "on-name", name: "On name", procedure: null, dogCount: 0 },
      ],
      dogs: [],
    },
  ],
  dogs: [],
};
const onboardingPath = endpoint("onboarding");
let progress: Onboarding;
let patchResult: Promise<void> | undefined;
const observePatch = vi.fn<(patch: OnboardingPatch) => void>();

function renderUi(ui: React.ReactNode, store = createStore()) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <Provider store={store}>
      <QueryClientProvider client={client}>
        <TourActionsProvider>{ui}</TourActionsProvider>
      </QueryClientProvider>
    </Provider>,
  );
  return userEvent.setup();
}

beforeEach(() => {
  vi.clearAllMocks();
  patchResult = undefined;
  progress = createOnboarding();
  server.use(
    http.get(onboardingPath, () => HttpResponse.json(progress)),
    http.get(endpoint("dogs"), () =>
      HttpResponse.json(progress.hasDog ? [{ id: "dog-1", name: "Bára" }] : []),
    ),
    http.patch<never, OnboardingPatch>(onboardingPath, async ({ request }) => {
      const patch = await request.json();
      observePatch(patch);
      await patchResult;
      // Refetches after the save see the new step, including automatic advances.
      progress = { ...progress, ...patch };
      return new HttpResponse(null, { status: 204 });
    }),
  );
  state.pathname = "/overview";
  state.search = {};
});

describe("onboarding tour", () => {
  it("rejects malformed onboarding progress before caching it", async () => {
    server.use(
      http.get(onboardingPath, () =>
        HttpResponse.json({ ...progress, hasDog: "false" }),
      ),
    );
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const query = onboardingQueryOptions("owner");

    await expect(client.fetchQuery(query)).rejects.toBeInstanceOf(ZodError);
    expect(client.getQueryData(query.queryKey)).toBeUndefined();
  });

  it("welcomes a new user without a dog and starts with adding one", async () => {
    progress = createOnboarding();
    const user = renderUi(<OnboardingTour />);

    expect(
      await screen.findByRole("heading", { name: "Welcome to TrainLoop" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Guide")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Start" }));

    await waitFor(() =>
      expect(observePatch).toHaveBeenCalledWith({
        status: "active",
        step: "addDog",
      }),
    );
  });

  it("is left with Skip and stays away for users who have a dog", async () => {
    progress = createOnboarding();
    const user = renderUi(<OnboardingTour />);
    await user.click(await screen.findByRole("button", { name: "Skip" }));

    await waitFor(() =>
      expect(observePatch).toHaveBeenCalledWith({ status: "dismissed" }),
    );
  });

  it("never starts for a user who already has a dog", async () => {
    progress = createOnboarding({ hasDog: true });
    renderUi(<OnboardingTour />);
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("highlights the action's element without a Next button and closes on Escape", async () => {
    progress = createOnboarding({ status: "active", step: "addDog" });
    const target = document.createElement("button");
    target.dataset.tour = "add-dog";
    target.getBoundingClientRect = () =>
      ({ x: 16, y: 300, width: 248, height: 36 }) as DOMRect;
    document.body.append(target);
    const user = renderUi(<OnboardingTour />);

    expect(
      await screen.findByRole("heading", { name: "Add a dog" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Step 1 of 7")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Next" }),
    ).not.toBeInTheDocument();
    await user.keyboard("{Escape}");

    await waitFor(() =>
      expect(observePatch).toHaveBeenCalledWith({ status: "dismissed" }),
    );
    target.remove();
  });

  it("waits while the action's dialog is open", async () => {
    progress = createOnboarding({ status: "active", step: "addDog" });
    const backdrop = document.createElement("div");
    backdrop.className = "modal__backdrop";
    document.body.append(backdrop);
    renderUi(<OnboardingTour />);
    await act(() => new Promise((resolve) => setTimeout(resolve, 700)));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    backdrop.remove();
    // The target never showed up, so the bubble falls back to the centre.
    expect(
      await screen.findByRole("heading", { name: "Add a dog" }),
    ).toBeInTheDocument();
  });

  it("closes the phone menu once the next step is on the page", async () => {
    progress = createOnboarding({ status: "active", step: "dogProfile" });
    const store = createStore();
    store.set(mobileSidebarOpenAtom, true);
    renderUi(<OnboardingTour />, store);

    await waitFor(() => expect(store.get(mobileSidebarOpenAtom)).toBe(false));
  });

  it("keeps the phone menu open while its item is the target", async () => {
    progress = createOnboarding({ status: "active", step: "addDog" });
    const store = createStore();
    store.set(mobileSidebarOpenAtom, true);
    renderUi(<OnboardingTour />, store);
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

    expect(store.get(mobileSidebarOpenAtom)).toBe(true);
  });

  it("replaces success toasts but keeps errors", async () => {
    progress = createOnboarding({ status: "active", step: "dogProfile" });
    state.pathname = "/dogs/dog-1";
    const close = vi.spyOn(toast, "close");
    renderUi(<OnboardingTour />);

    let success = "";
    act(() => {
      success = toast.success("Saved");
      toast.danger("Failed");
    });

    await waitFor(() => expect(close).toHaveBeenCalledWith(success));
    expect(close).toHaveBeenCalledTimes(1);
    act(() => toast.clear());
    close.mockRestore();
  });

  it("asks for a goal on an own discipline instead of moving on", async () => {
    progress = createOnboarding({
      status: "active",
      step: "assignDiscipline",
      disciplineId: "own",
    });
    state.pathname = "/dogs/dog-1/disciplines/own";
    const target = document.createElement("button");
    target.dataset.tour = "add-goal";
    target.getBoundingClientRect = () =>
      ({ x: 900, y: 300, width: 120, height: 36 }) as DOMRect;
    document.body.append(target);
    renderUi(<OnboardingTour />);

    expect(
      await screen.findByRole("heading", {
        name: "Add a goal and an exercise",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Step 3 of 7")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Back" }),
    ).not.toBeInTheDocument();
    expect(observePatch).not.toHaveBeenCalled();
    expect(state.navigate).not.toHaveBeenCalled();
    target.remove();
  });

  it("continues once the own discipline has its first exercise", async () => {
    progress = createOnboarding({
      status: "active",
      step: "assignDiscipline",
      disciplineId: "own",
      hasGoal: true,
      hasExercise: true,
    });
    state.pathname = "/dogs/dog-1/disciplines/own";
    renderUi(<OnboardingTour />);

    await waitFor(() =>
      expect(observePatch).toHaveBeenCalledWith({
        status: "active",
        step: "openCalendar",
      }),
    );
  });

  it("opens the week of an exercise planned for later (step 6)", async () => {
    progress = createOnboarding({
      status: "active",
      step: "event",
      eventId: "event-1",
      eventStartsAt: "2026-11-18T16:00:00.000Z",
    });
    state.pathname = "/calendar";
    state.search = { view: "week", date: "2026-11-08" };
    renderUi(<OnboardingTour />);

    await waitFor(() => expect(state.navigate).toHaveBeenCalled());
    const { search } = state.navigate.mock.calls[0]![0] as {
      search: (prev: Record<string, string>) => Record<string, string>;
    };
    expect(search({ lng: "en", view: "month" })).toEqual({
      lng: "en",
      view: "week",
      date: "2026-11-18",
    });
  });

  it("stays on the week that already shows the exercise", async () => {
    progress = createOnboarding({
      status: "active",
      step: "event",
      eventId: "event-1",
      eventStartsAt: "2026-11-18T16:00:00.000Z",
    });
    state.pathname = "/calendar";
    state.search = { view: "week", date: "2026-11-16" };
    renderUi(<OnboardingTour />);
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

    expect(state.navigate).not.toHaveBeenCalled();
  });

  it("moves on once the calendar is open", async () => {
    progress = createOnboarding({ status: "active", step: "openCalendar" });
    state.pathname = "/calendar";
    renderUi(<OnboardingTour />);

    await waitFor(() =>
      expect(observePatch).toHaveBeenCalledWith({
        status: "active",
        step: "schedule",
      }),
    );
  });
});

describe("tour state", () => {
  function Probe() {
    const tour = useTour();
    const client = useQueryClient();
    return (
      <>
        <p>{tour.step}</p>
        <button onClick={() => tour.go("dogProfile")}>go</button>
        <button onClick={() => void client.invalidateQueries()}>refetch</button>
      </>
    );
  }

  it("keeps a move while a refetch from before it brings back the old step", async () => {
    progress = createOnboarding({ status: "active", step: "addDog" });
    let saved = () => {};
    patchResult = new Promise<void>((resolve) => (saved = resolve));
    const user = renderUi(<Probe />);
    expect(await screen.findByText("addDog")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "go" }));
    expect(await screen.findByText("dogProfile")).toBeInTheDocument();
    // The server hasn't stored the move yet and still answers addDog.
    await user.click(screen.getByRole("button", { name: "refetch" }));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.getByText("dogProfile")).toBeInTheDocument();

    progress = createOnboarding({ status: "active", step: "dogProfile" });
    act(() => saved());
    await waitFor(() => expect(observePatch).toHaveBeenCalledTimes(1));
    expect(screen.getByText("dogProfile")).toBeInTheDocument();
  });
});

describe("getting started card", () => {
  it("shows progress after the tour was left and resumes at the first open item", async () => {
    progress = createOnboarding({ status: "dismissed", hasDog: true });
    const user = renderUi(<GettingStartedCard />);

    expect(
      await screen.findByRole("region", {
        name: "Getting started · 1 of 3 done",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("(Done)", { exact: false })).toBeInTheDocument();
    await user.click(
      screen.getAllByRole("button", { name: "Continue the guide" })[0]!,
    );

    await waitFor(() =>
      expect(observePatch).toHaveBeenCalledWith({
        status: "active",
        step: "assignDiscipline",
      }),
    );
  });

  it("hides for good with its close button", async () => {
    progress = createOnboarding({ status: "dismissed" });
    const user = renderUi(<GettingStartedCard />);
    await user.click(
      await screen.findByRole("button", { name: "Hide Getting started" }),
    );

    await waitFor(() =>
      expect(observePatch).toHaveBeenCalledWith({ cardHidden: true }),
    );
  });

  it("is not shown during or after the tour", async () => {
    progress = createOnboarding({ status: "completed" });
    renderUi(<GettingStartedCard />);
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });
});

describe("discipline dialog in the guide (O5)", () => {
  const dog = {
    id: "dog-1",
    name: "Bára",
    disciplines: [],
  } as unknown as DogProfile;
  const summary: DisciplineSummary = {
    id: "recall",
    name: "Reliable recall",
    description: null,
    category: "everyday",
    catalogKey: "recall",
    goalCount: 1,
    exerciseCount: 1,
    dogs: [],
  };

  const copied = { ...summary, id: "copy-1" };
  let library: DisciplineSummary[];
  const selection =
    vi.fn<(dogId: string, disciplineId: string, body: unknown) => void>();
  const copy = vi.fn<(body: unknown) => void>();
  const copyPath = endpoint("catalog/recall/copy");

  function copyDiscipline() {
    library = [copied];
    return HttpResponse.json({ id: copied.id, created: true });
  }

  beforeEach(() => {
    library = [];
    server.use(
      http.get(endpoint("users/me/subscription"), () =>
        HttpResponse.json(createPlusSubscription()),
      ),
      http.get(endpoint("disciplines"), () => HttpResponse.json(library)),
      http.get(endpoint("disciplines/:disciplineId"), ({ params }) =>
        HttpResponse.json({ ...recall, id: params.disciplineId }),
      ),
      http.get(endpoint("catalog"), () => HttpResponse.json(catalog)),
    );
  });

  it("offers the library, assigns the chosen discipline and moves the guide on", async () => {
    progress = createOnboarding({
      status: "active",
      step: "assignDiscipline",
    });
    library = [summary];
    server.use(
      http.put(
        endpoint("dogs/:dogId/disciplines/:disciplineId/selection"),
        async ({ params, request }) => {
          selection(
            String(params.dogId),
            String(params.disciplineId),
            await request.json(),
          );
          return new HttpResponse(null, { status: 204 });
        },
      ),
    );
    const onClose = vi.fn();
    const user = renderUi(
      <AssignDisciplineDialog dog={dog} onClose={onClose} onCustom={vi.fn()} />,
    );

    // The first discipline starts picked, as in Figma O5.
    expect(
      await screen.findByRole("radio", { name: "Reliable recall" }),
    ).toBeChecked();
    expect(
      screen.getByRole("radio", { name: "Your own discipline" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.click(await screen.findByRole("button", { name: "Select all" }));
    await user.click(screen.getByRole("button", { name: /Assign/ }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    // An assignment of the library discipline, never a copy.
    expect(selection).toHaveBeenCalledWith("dog-1", "recall", {
      goals: [{ goalId: "home", exerciseIds: ["on-name"] }],
    });
    await waitFor(() =>
      expect(observePatch).toHaveBeenCalledWith({
        status: "active",
        step: "openCalendar",
      }),
    );
  });

  it("opens an empty library on the first catalog category, copies the pick and assigns the copy", async () => {
    progress = createOnboarding({
      status: "active",
      step: "assignDiscipline",
    });
    server.use(
      http.post(copyPath, async ({ request }) => {
        copy(await request.json());
        return copyDiscipline();
      }),
    );
    server.use(
      http.put(
        endpoint("dogs/:dogId/disciplines/:disciplineId/selection"),
        async ({ params, request }) => {
          selection(
            String(params.dogId),
            String(params.disciplineId),
            await request.json(),
          );
          return new HttpResponse(null, { status: 204 });
        },
      ),
    );
    const onClose = vi.fn();
    const user = renderUi(
      <AssignDisciplineDialog dog={dog} onClose={onClose} onCustom={vi.fn()} />,
    );

    expect(
      await screen.findByRole("button", { name: /^Everyday life/ }),
    ).toHaveAttribute("aria-expanded", "true");
    const recallRadio = screen.getByRole("radio", { name: "Reliable recall" });
    expect(recallRadio).toBeChecked();
    // Both disciplines of the open area, then your own discipline; the
    // other areas stay collapsed.
    const radios = screen.getAllByRole("radio");
    expect(radios).toHaveLength(3);
    expect(radios.at(-1)).toHaveAccessibleName("Your own discipline");
    await user.click(screen.getByRole("radio", { name: "Loose-lead walking" }));
    await user.click(screen.getByRole("radio", { name: "Reliable recall" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));

    await user.click(await screen.findByRole("button", { name: "Select all" }));
    expect(copy).toHaveBeenCalledWith({ lng: "en" });
    await user.click(screen.getByRole("button", { name: /Assign/ }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(selection).toHaveBeenCalledWith("dog-1", "copy-1", {
      goals: [{ goalId: "home", exerciseIds: ["on-name"] }],
    });
  });

  it("stays on the first step with an error when copying fails, and retries", async () => {
    progress = createOnboarding();
    server.use(http.post(copyPath, () => HttpResponse.error()));
    const user = renderUi(
      <AssignDisciplineDialog dog={dog} onClose={vi.fn()} onCustom={vi.fn()} />,
    );
    await screen.findByRole("radio", { name: "Reliable recall" });
    await user.click(screen.getByRole("button", { name: "Continue" }));

    expect(
      await screen.findByText(
        "The discipline couldn't be opened. Please try again.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Step 1 of 2 · Discipline")).toBeInTheDocument();
    server.use(http.post(copyPath, copyDiscipline));
    await user.click(screen.getByRole("button", { name: "Continue" }));

    expect(
      await screen.findByRole("button", { name: "Select all" }),
    ).toBeInTheDocument();
  });

  it("uses the handler's copy of a ready-made discipline and disables one the dog trains", async () => {
    progress = createOnboarding();
    library = [summary];
    const trained = {
      ...dog,
      disciplines: [{ id: "recall" }],
    } as unknown as DogProfile;
    const user = renderUi(
      <AssignDisciplineDialog dog={trained} onClose={vi.fn()} />,
    );

    // Nothing of the handler's left to assign: every area starts collapsed.
    const everyday = await screen.findByRole("button", {
      name: /^Everyday life/,
    });
    expect(everyday).toHaveAttribute("aria-expanded", "false");
    await user.click(everyday);
    expect(
      screen.getByRole("radio", { name: "Reliable recall" }),
    ).toBeDisabled();
    expect(screen.getByText("Bára already trains it")).toBeInTheDocument();
    expect(
      screen.queryByRole("radio", { name: "Your own discipline" }),
    ).not.toBeInTheDocument();
  });

  it("hands over to your own discipline from a catalog category", async () => {
    progress = createOnboarding();
    const onCustom = vi.fn();
    const user = renderUi(
      <AssignDisciplineDialog
        dog={dog}
        onClose={vi.fn()}
        onCustom={onCustom}
      />,
    );

    await user.click(
      await screen.findByRole("radio", { name: "Your own discipline" }),
    );
    await user.click(screen.getByRole("button", { name: "Continue" }));

    expect(onCustom).toHaveBeenCalled();
  });
});
