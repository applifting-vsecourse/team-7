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
import type { z } from "zod";

import type { dogSchema } from "@/entities/dog/api/dogsQueryOptions";
import { selectedDogIdsAtom } from "@/entities/dog/atoms/selectedDogIdsAtom";
import type { eventSchema } from "@/entities/event/api/eventsQueryOptions";
import { ThemeController } from "@/hooks/useTheme";
import { routeTree } from "@/routeTree.gen";
import { endpoint } from "@/test/endpoint";
import { createOnboarding } from "@/test/fixtures/onboarding";
import { createPlusSubscription } from "@/test/fixtures/subscription";
import { server } from "@/test/msw";
import { installNativeMultipart } from "@/test/nativeMultipart";

import type { overviewSchema } from "@/features/overview/api/overviewQueryOptions";

// The photo schema captures jsdom's File before the multipart hooks run.
// Uploaded files use that class; the mocked canvas emits a native Blob.
const PhotoFile = File;
installNativeMultipart();

const state = vi.hoisted(() => ({
  signedIn: false,
  isMobile: false,
  drawPhoto: vi.fn(),
}));

type Dog = z.input<typeof dogSchema>;
let dogs: Dog[];
const dogsPath = endpoint("dogs");
const avatarPath = endpoint("dogs/dog-1/avatar");
const observeAdd = vi.fn<(body: unknown) => void>();
const observeAvatar = vi.fn<(body: FormData) => void>();
const overview: z.input<typeof overviewSchema> = {
  today: "2026-10-25",
  tomorrow: "2026-10-26",
  events: [],
  neglected: [],
  stats: {
    weekStart: "2026-10-19",
    weekEnd: "2026-10-25",
    completedExercises: 0,
    plannedExercises: 0,
    streakDays: 0,
    trainingMinutes: 0,
    satisfaction: null,
    satisfactionHistory: [],
  },
};

function plannedExercise(
  dog: Dog,
  startsAt: string,
): z.input<typeof eventSchema> {
  return {
    id: "planned-1",
    kind: "exercise",
    dogId: dog.id,
    startsAt,
    durationMinutes: 10,
    rating: null,
    note: null,
    completedAt: null,
    paused: false,
    hasVideo: false,
    dog: { id: dog.id, name: dog.name, avatarVersion: null },
    exercise: {
      id: "e1",
      name: "Recall",
      procedure: null,
      goal: {
        id: "g1",
        name: "Reliable recall",
        discipline: { id: "d1", name: "Obedience" },
      },
    },
  };
}

vi.mock("@/features/auth/lib/auth-client", () => ({
  authClient: {
    getSession: vi.fn(async () => ({
      data: state.signedIn
        ? {
            user: {
              id: "user-1",
              name: "Test User",
              email: "test@example.com",
              emailVerified: true,
            },
          }
        : null,
      error: null,
    })),
    signIn: {
      email: vi.fn(async () => {
        state.signedIn = true;
        return { error: null };
      }),
    },
  },
}));

function renderRoute(path: string, store = createStore()) {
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
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <ThemeController>
          <RouterProvider router={router} />
        </ThemeController>
      </QueryClientProvider>
    </Provider>,
  );
  return router;
}

describe("overview routing", () => {
  afterEach(() => vi.restoreAllMocks());

  beforeEach(() => {
    toast.clear();
    state.signedIn = false;
    state.isMobile = false;
    vi.clearAllMocks();
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      writable: true,
      value: vi.fn(() => "blob:dog-photo"),
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      writable: true,
      value: vi.fn(),
    });
    Object.defineProperty(HTMLImageElement.prototype, "decode", {
      configurable: true,
      writable: true,
      value: vi.fn().mockResolvedValue(undefined),
    });
    vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(
      640,
    );
    vi.spyOn(
      HTMLImageElement.prototype,
      "naturalHeight",
      "get",
    ).mockReturnValue(320);
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      drawImage: state.drawPhoto,
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
      (callback) => callback(new Blob(["resized"], { type: "image/webp" })),
    );
    vi.spyOn(window, "matchMedia").mockImplementation((media) => ({
      matches: state.isMobile && media === "(max-width: 767px)",
      media,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
    dogs = [{ id: "dog-1", name: "Test User's dog" }];
    server.use(
      http.get(endpoint("users/me/subscription"), () =>
        HttpResponse.json(createPlusSubscription()),
      ),
      http.get(endpoint("onboarding"), () =>
        HttpResponse.json(createOnboarding({ status: "completed" })),
      ),
      http.get(endpoint("overview"), () => HttpResponse.json(overview)),
      http.get(dogsPath, () => HttpResponse.json(dogs)),
      http.get(endpoint("dogs/archived"), () => HttpResponse.json([])),
      http.get(endpoint("events"), () => HttpResponse.json([])),
      http.get(endpoint("dogs/:dogId/share"), () =>
        HttpResponse.json({ share: null }),
      ),
      http.get(endpoint("dogs/:dogId"), ({ params }) => {
        const dog = dogs.find(({ id }) => id === params.dogId);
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
    );
  });

  it("sends visitors to login and preserves the overview destination", async () => {
    const router = renderRoute("/overview");
    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
    expect(decodeURIComponent(router.state.location.search.from ?? "")).toBe(
      "/overview",
    );
    expect(
      await screen.findByRole("heading", { name: "Sign in" }),
    ).toBeInTheDocument();
  });

  it("shows the authenticated overview with the user's dog in the sidebar", async () => {
    state.signedIn = true;
    renderRoute("/overview");
    expect(
      await screen.findByRole("heading", { name: "Overview" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Overview" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Calendar" })).toHaveAttribute(
      "href",
      "/calendar",
    );
    // Plans are out of the MVP, so the navigation must not offer them.
    expect(screen.queryByText("Plans")).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "My dogs" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "User menu" }),
    ).toBeInTheDocument();
    expect(
      (await screen.findAllByText("Test User's dog")).length,
    ).toBeGreaterThan(0);
  });

  it("links a failed renewal to the mock payment flow", async () => {
    state.signedIn = true;
    server.use(
      http.get(endpoint("users/me/subscription"), () =>
        HttpResponse.json(
          createPlusSubscription({
            status: "pastDue",
            paidUntil: "2027-01-01T08:00:00.000Z",
            graceEndsAt: "2027-01-08T08:00:00.000Z",
          }),
        ),
      ),
    );
    renderRoute("/overview?lng=en");
    expect(
      await screen.findByText(
        "Pay by 1/8/2027 or your plan will switch to Free.",
      ),
    ).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Pay" }));
    expect(
      await screen.findByRole("dialog", { name: "Pay for Plus" }),
    ).toBeVisible();
  });

  it("preserves the receipt destination through login", async () => {
    const router = renderRoute("/subscription?lng=en");
    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
    expect(decodeURIComponent(router.state.location.search.from ?? "")).toBe(
      "/subscription?lng=en",
    );
  });

  it("shows payment history for the signed-in account on its own page", async () => {
    state.signedIn = true;
    server.use(
      http.get(endpoint("users/me/subscription/payments"), () =>
        HttpResponse.json([]),
      ),
    );
    renderRoute("/subscription?lng=en");
    expect(
      await screen.findByRole("heading", { level: 1, name: "Subscription" }),
    ).toBeVisible();
    expect(
      await screen.findByText(/Your Plus payments will appear here/),
    ).toBeVisible();
  });

  it("protects the calendar and preserves its language in the login destination", async () => {
    const router = renderRoute("/calendar?lng=en");
    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
    expect(decodeURIComponent(router.state.location.search.from ?? "")).toBe(
      "/calendar?lng=en",
    );
  });

  it("navigates to the calendar, changes weeks, and returns to this week", async () => {
    state.signedIn = true;
    const exercise = plannedExercise(dogs[0]!, new Date().toISOString());
    server.use(
      http.get(endpoint("events"), ({ request }) => {
        const { searchParams } = new URL(request.url);
        const from = searchParams.get("from");
        const to = searchParams.get("to");
        return HttpResponse.json(
          from && to && exercise.startsAt >= from && exercise.startsAt < to
            ? [exercise]
            : [],
        );
      }),
    );
    const user = userEvent.setup();
    const router = renderRoute("/overview?lng=en");
    await user.click(await screen.findByRole("link", { name: "Calendar" }));
    expect(
      await screen.findByRole("heading", { name: "Calendar" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/calendar");
    expect(router.state.location.search.lng).toBe("en");
    expect(screen.getByRole("link", { name: "Calendar" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Overview" })).not.toHaveAttribute(
      "aria-current",
    );
    const calendar = within(
      screen.getByRole("region", { name: "Weekly overview" }),
    );
    expect(calendar.getAllByRole("time")).toHaveLength(7);
    const currentWeek = calendar
      .getAllByRole("time")
      .map((time) => time.getAttribute("datetime"));
    expect(await calendar.findAllByRole("article")).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Next week" }));
    const nextWeek = calendar
      .getAllByRole("time")
      .map((time) => time.getAttribute("datetime"));
    expect(nextWeek).not.toEqual(currentWeek);
    expect(calendar.queryByRole("article")).not.toBeInTheDocument();
    expect(calendar.getAllByText("No exercises to display.")).toHaveLength(7);
    await user.click(screen.getByRole("button", { name: "Previous week" }));
    expect(
      calendar
        .getAllByRole("time")
        .map((time) => time.getAttribute("datetime")),
    ).toEqual(currentWeek);
    await user.click(screen.getByRole("button", { name: "Previous week" }));
    expect(
      calendar
        .getAllByRole("time")
        .map((time) => time.getAttribute("datetime")),
    ).not.toEqual(nextWeek);
    await user.click(screen.getByRole("button", { name: "This week" }));
    expect(
      calendar
        .getAllByRole("time")
        .map((time) => time.getAttribute("datetime")),
    ).toEqual(currentWeek);
    expect(await calendar.findAllByRole("article")).toHaveLength(1);
  });

  it("selects all dogs by default and updates the shared atom from selections", async () => {
    state.signedIn = true;
    dogs = [
      { id: "dog-1", name: "Buddy" },
      { id: "dog-2", name: "Luna" },
    ];
    const store = createStore();
    const user = userEvent.setup();
    renderRoute("/overview", store);
    const filter = within(
      await screen.findByRole("group", { name: "Filter by dog" }),
    );
    const buddy = filter.getByRole("checkbox", { name: "Buddy" });
    const luna = filter.getByRole("checkbox", { name: "Luna" });
    const all = filter.getByRole("checkbox", { name: "All" });

    // Everything is selected by default.
    expect(store.get(selectedDogIdsAtom)).toBeNull();
    expect(all).toBeChecked();
    expect(buddy).toBeChecked();
    expect(luna).toBeChecked();

    await user.click(buddy);
    expect(store.get(selectedDogIdsAtom)).toEqual(["dog-2"]);
    expect(buddy).not.toBeChecked();
    expect(all).toBePartiallyChecked();
    await user.click(buddy);
    expect(store.get(selectedDogIdsAtom)).toBeNull();
    expect(all).toBeChecked();
    await user.click(all);
    expect(store.get(selectedDogIdsAtom)).toEqual([]);
    expect(buddy).not.toBeChecked();
    await user.click(luna);
    expect(store.get(selectedDogIdsAtom)).toEqual(["dog-2"]);
    await user.click(all);
    expect(store.get(selectedDogIdsAtom)).toBeNull();
    await user.keyboard(" ");
    expect(store.get(selectedDogIdsAtom)).toEqual([]);
    expect(buddy).not.toBeChecked();
    expect(luna).not.toBeChecked();
  });

  it("retries loading the dog filter after a failed request", async () => {
    state.signedIn = true;
    server.use(
      http.get(dogsPath, () =>
        HttpResponse.json({ message: "Request failed" }, { status: 500 }),
      ),
    );
    const user = userEvent.setup();
    renderRoute("/overview");
    const retry = await screen.findByRole("button", { name: "Try again" });
    dogs = [{ id: "dog-1", name: "Buddy" }];
    server.use(http.get(dogsPath, () => HttpResponse.json(dogs)));
    await user.click(retry);
    expect(
      await screen.findByRole("checkbox", { name: "Buddy" }),
    ).toBeInTheDocument();
  });

  it("shows an empty state when the user has no dogs", async () => {
    state.signedIn = true;
    dogs = [];

    renderRoute("/overview");

    expect(await screen.findByText("No dogs yet.")).toBeInTheDocument();
  });

  it("hides the sidebar on mobile and opens a dismissible navigation drawer", async () => {
    state.signedIn = true;
    state.isMobile = true;
    const user = userEvent.setup();
    renderRoute("/overview");
    const trigger = await screen.findByRole("button", { name: "Open menu" });
    expect(
      screen.queryByRole("navigation", { name: "Main navigation" }),
    ).not.toBeInTheDocument();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    await user.click(trigger);
    const drawer = screen.getByRole("dialog", { name: "Main navigation" });
    expect(drawer).toBeInTheDocument();
    expect(
      (await screen.findAllByText("Test User's dog")).length,
    ).toBeGreaterThan(0);
    expect(within(drawer).queryByText("Plans")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close menu" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(trigger).toHaveFocus());
    await user.click(trigger);
    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    await user.click(trigger);
    await user.click(screen.getByRole("link", { name: "Overview" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });

  it("opens the add-dog dialog inside the mobile drawer", async () => {
    state.signedIn = true;
    state.isMobile = true;
    const user = userEvent.setup();
    renderRoute("/overview");
    await user.click(await screen.findByRole("button", { name: "Open menu" }));
    await user.click(screen.getByRole("button", { name: "Add dog" }));
    await user.type(screen.getByRole("textbox", { name: "Name" }), "Buddy");
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Buddy");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(await screen.findByRole("button", { name: "Discard" }));
    expect(
      await screen.findByRole("dialog", { name: "Main navigation" }),
    ).toBeInTheDocument();
  });

  function mockAddDog(dog: Dog) {
    server.use(
      http.post(dogsPath, async ({ request }) => {
        const isMultipart = request.headers
          .get("content-type")
          ?.startsWith("multipart/form-data");
        observeAdd(
          isMultipart ? await request.formData() : await request.json(),
        );
        dogs = [...dogs, dog];
        return HttpResponse.json(dog, { status: 201 });
      }),
    );
  }

  it("adds a named dog from the sidebar dialog and opens its page", async () => {
    state.signedIn = true;
    mockAddDog({ id: "dog-2", name: "Buddy" });
    const user = userEvent.setup();
    const router = renderRoute("/overview");
    await user.click(await screen.findByRole("button", { name: "Add dog" }));

    expect(screen.getByRole("dialog", { name: "Add dog" })).toBeInTheDocument();
    const name = screen.getByRole("textbox", { name: "Name" });
    const submit = screen.getAllByRole("button", { name: "Add dog" }).at(-1)!;
    expect(submit).toBeEnabled();
    await user.click(submit);
    expect(
      await screen.findByText("Enter the dog's name."),
    ).toBeInTheDocument();
    expect(observeAdd).not.toHaveBeenCalled();
    await user.type(name, "   ");
    await user.click(submit);
    expect(name).toHaveAccessibleDescription("Enter the dog's name.");
    expect(observeAdd).not.toHaveBeenCalled();
    await user.type(name, "Buddy  ");
    await user.click(submit);

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(observeAdd).toHaveBeenCalledWith({ name: "Buddy" });
    expect(await screen.findByText("Buddy was added")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/dogs/dog-2");
    expect(
      await screen.findByRole("heading", { name: "Buddy" }),
    ).toBeInTheDocument();
  });

  it("sends the optional breed and birth date with a new dog", async () => {
    state.signedIn = true;
    mockAddDog({ id: "dog-2", name: "Bára" });
    const user = userEvent.setup();
    renderRoute("/overview?lng=en");
    await user.click(await screen.findByRole("button", { name: "Add dog" }));
    await user.type(screen.getByRole("textbox", { name: "Name" }), "Bára");
    await user.type(
      screen.getByRole("textbox", { name: "Breed" }),
      "Border kolie",
    );
    await user.click(screen.getByRole("spinbutton", { name: /month/i }));
    await user.keyboard("05");
    await user.click(screen.getByRole("spinbutton", { name: /day/i }));
    await user.keyboard("03");
    await user.click(screen.getByRole("spinbutton", { name: /year/i }));
    await user.keyboard("2022");
    await user.click(
      screen.getAllByRole("button", { name: "Add dog" }).at(-1)!,
    );

    expect(await screen.findByText("Bára was added")).toBeInTheDocument();
    expect(observeAdd).toHaveBeenCalledWith({
      name: "Bára",
      breed: "Border kolie",
      birthDate: "2022-05-03",
    });
  });

  it("rejects a birth date in the future", async () => {
    state.signedIn = true;
    mockAddDog({ id: "dog-2", name: "Bára" });
    const user = userEvent.setup();
    renderRoute("/overview?lng=en");
    await user.click(await screen.findByRole("button", { name: "Add dog" }));
    await user.type(screen.getByRole("textbox", { name: "Name" }), "Bára");
    await user.click(screen.getByRole("spinbutton", { name: /month/i }));
    await user.keyboard("01");
    await user.click(screen.getByRole("spinbutton", { name: /day/i }));
    await user.keyboard("01");
    await user.click(screen.getByRole("spinbutton", { name: /year/i }));
    await user.keyboard("2999");
    await user.click(
      screen.getAllByRole("button", { name: "Add dog" }).at(-1)!,
    );

    expect(
      await screen.findByText("The date of birth can't be in the future."),
    ).toBeInTheDocument();
    expect(observeAdd).not.toHaveBeenCalled();
  });

  it("allows cancelling the dialog and keeps the name after a failed save", async () => {
    state.signedIn = true;
    server.use(
      http.post(dogsPath, () =>
        HttpResponse.json({ message: "Request failed" }, { status: 500 }),
      ),
    );
    const user = userEvent.setup();
    renderRoute("/overview");
    await user.click(await screen.findByRole("button", { name: "Add dog" }));
    await user.type(screen.getByRole("textbox", { name: "Name" }), "Buddy");
    await user.click(screen.getByRole("button", { name: "Add dog" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to add your dog",
    );
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Buddy");
    // Unsaved input asks first; keeping it leaves the draft in place.
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(
      await screen.findByRole("button", { name: "Keep editing" }),
    );
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Buddy");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(await screen.findByRole("button", { name: "Discard" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    await user.click(screen.getByRole("button", { name: "Add dog" }));
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("validates the optional photo and allows clearing an invalid selection", async () => {
    state.signedIn = true;
    mockAddDog({ id: "dog-2", name: "Buddy" });
    const user = userEvent.setup();
    renderRoute("/overview");
    await user.click(await screen.findByRole("button", { name: "Add dog" }));
    await user.type(screen.getByRole("textbox", { name: "Name" }), "Buddy");
    const photo = screen.getByLabelText("Photo");
    await user.upload(
      photo,
      new PhotoFile([new Uint8Array(5 * 1024 * 1024 + 1)], "large.png", {
        type: "image/png",
      }),
    );
    await user.click(screen.getByRole("button", { name: "Add dog" }));
    expect(observeAdd).not.toHaveBeenCalled();
    expect(photo).toHaveFocus();
    expect(photo).toHaveAccessibleDescription(
      expect.stringContaining("Choose a valid JPEG"),
    );
    await user.click(screen.getByRole("button", { name: "Clear selection" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add dog" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(observeAdd).toHaveBeenCalledWith({ name: "Buddy" });
  });

  it("keeps the form open and disables controls while saving", async () => {
    state.signedIn = true;
    let finish!: (dog: { id: string; name: string }) => void;
    const pending = new Promise<Dog>((resolve) => {
      finish = resolve;
    });
    server.use(
      http.post(dogsPath, async () => {
        const dog = await pending;
        dogs = [...dogs, dog];
        return HttpResponse.json(dog, { status: 201 });
      }),
    );
    const user = userEvent.setup();
    renderRoute("/overview");
    await user.click(await screen.findByRole("button", { name: "Add dog" }));
    await user.type(screen.getByRole("textbox", { name: "Name" }), "Buddy");
    const submit = screen.getByRole("button", { name: "Add dog" });
    await user.click(submit);
    expect(submit).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
    expect(screen.getByRole("textbox", { name: "Name" })).toBeDisabled();
    await user.keyboard("{Escape}");
    expect(screen.getByRole("dialog", { name: "Add dog" })).toBeInTheDocument();
    finish({ id: "dog-2", name: "Buddy" });
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });

  it("adds a dog with a positioned photo in one request", async () => {
    state.signedIn = true;
    mockAddDog({ id: "dog-2", name: "Buddy" });
    const user = userEvent.setup();
    renderRoute("/overview");
    await user.click(await screen.findByRole("button", { name: "Add dog" }));
    await user.type(screen.getByRole("textbox", { name: "Name" }), "Buddy");
    const file = new PhotoFile(["photo"], "buddy.png", { type: "image/png" });
    await user.upload(screen.getByLabelText("Photo"), file);
    expect(
      screen.getByRole("application", { name: "Dog avatar preview" }).tagName,
    ).toBe("CANVAS");
    await user.click(screen.getByRole("button", { name: "Add dog" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    const body = observeAdd.mock.lastCall?.[0] as FormData;
    expect(body.get("file")).toMatchObject({
      name: "avatar.webp",
      type: "image/webp",
    });
    expect(body.has("position")).toBe(false);
    expect(body.get("name")).toBe("Buddy");
    expect(vi.mocked(URL).revokeObjectURL).toHaveBeenCalledWith(
      "blob:dog-photo",
    );
  });

  it("replaces and removes an existing dog's photo on its page", async () => {
    state.signedIn = true;
    server.use(
      http.put(avatarPath, async ({ request }) => {
        observeAvatar(await request.formData());
        const dog = { id: "dog-1", name: "Buddy", avatarVersion: "new" };
        dogs = [dog];
        return HttpResponse.json(dog);
      }),
      http.delete(avatarPath, () => {
        const dog = { id: "dog-1", name: "Buddy", avatarVersion: null };
        dogs = [dog];
        return HttpResponse.json(dog);
      }),
    );
    dogs = [{ id: "dog-1", name: "Buddy" }];
    const user = userEvent.setup();
    renderRoute("/dogs/dog-1");
    await user.click(
      await screen.findByRole("button", { name: "Change photo for Buddy" }),
    );
    const file = new PhotoFile(["photo"], "buddy.webp", { type: "image/webp" });
    await user.upload(screen.getByLabelText("Photo"), file);
    await waitFor(() =>
      expect(screen.getByRole("slider", { name: "Zoom" })).toBeEnabled(),
    );
    const canvas = screen.getByRole("application", {
      name: "Dog avatar preview",
    });
    canvas.focus();
    await user.keyboard("{ArrowLeft}");
    expect(state.drawPhoto).toHaveBeenLastCalledWith(
      expect.any(HTMLImageElement),
      166.4,
      0,
      320,
      320,
      0,
      0,
      512,
      512,
    );
    await user.click(screen.getByRole("button", { name: "Save photo" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    const body = observeAvatar.mock.lastCall?.[0];
    expect(body?.get("file")).toMatchObject({
      name: "avatar.webp",
      type: "image/webp",
    });
    expect(body?.has("position")).toBe(false);
    await user.click(
      screen.getByRole("button", { name: "Change photo for Buddy" }),
    );
    await user.click(screen.getByRole("button", { name: "Remove photo" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    await user.click(
      screen.getByRole("button", { name: "Change photo for Buddy" }),
    );
    expect(
      screen.queryByRole("button", { name: "Remove photo" }),
    ).not.toBeInTheDocument();
  });

  it("rejects oversized photos and allows choosing another photo", async () => {
    state.signedIn = true;
    const user = userEvent.setup();
    renderRoute("/dogs/dog-1");
    await user.click(
      await screen.findByRole("button", {
        name: "Change photo for Test User's dog",
      }),
    );
    await user.upload(
      screen.getByLabelText("Photo"),
      new PhotoFile([new Uint8Array(5 * 1024 * 1024 + 1)], "large.png", {
        type: "image/png",
      }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Choose a valid JPEG");
    expect(screen.getByRole("button", { name: "Save photo" })).toBeDisabled();
    await user.upload(
      screen.getByLabelText("Photo"),
      new PhotoFile(["small"], "small.png", { type: "image/png" }),
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save photo" })).toBeEnabled();
  });

  it("keeps the selected photo after a failed save", async () => {
    state.signedIn = true;
    server.use(
      http.put(avatarPath, () =>
        HttpResponse.json({ message: "Failed" }, { status: 500 }),
      ),
    );
    const user = userEvent.setup();
    renderRoute("/dogs/dog-1");
    await user.click(
      await screen.findByRole("button", {
        name: "Change photo for Test User's dog",
      }),
    );
    await user.upload(
      screen.getByLabelText("Photo"),
      new PhotoFile(["photo"], "dog.png", { type: "image/png" }),
    );
    await user.click(screen.getByRole("button", { name: "Save photo" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to save the photo",
    );
    expect(
      screen.getByRole("application", { name: "Dog avatar preview" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save photo" })).toBeEnabled();
  });

  it("opens a dog's page from the sidebar and marks it active", async () => {
    state.signedIn = true;
    const user = userEvent.setup();
    const router = renderRoute("/overview?lng=en");

    const link = await screen.findByRole("link", { name: "Test User's dog" });
    expect(link).toHaveAttribute("href", "/dogs/dog-1?lng=en");
    await user.click(link);

    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/dogs/dog-1"),
    );
    expect(
      await screen.findByRole("heading", { level: 1, name: "Test User's dog" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Test User's dog" }),
    ).toHaveAttribute("aria-current", "page");
    expect(
      screen.getByRole("button", { name: "Change photo for Test User's dog" }),
    ).toBeInTheDocument();
  });

  it("shows an error when the dogs cannot be loaded", async () => {
    state.signedIn = true;
    server.use(
      http.get(dogsPath, () =>
        HttpResponse.json({ message: "Request failed" }, { status: 500 }),
      ),
    );

    renderRoute("/overview");

    expect(
      (await screen.findAllByText("Unable to load your dogs.")).every(
        (message) => message.getAttribute("role") === "alert",
      ),
    ).toBe(true);
  });

  it("opens overview after login even when the cached session was anonymous", async () => {
    const user = userEvent.setup();
    const router = renderRoute("/login");
    await user.type(await screen.findByLabelText("Email"), "test@example.com");
    await user.type(screen.getByLabelText("Password"), "password");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(
      await screen.findByRole("heading", { name: "Overview" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/overview");
  });
});
