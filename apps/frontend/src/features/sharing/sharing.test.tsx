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
import { createStore, Provider } from "jotai";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ZodError, type z } from "zod";

import type { dogExerciseDetailSchema } from "@/entities/dog/api/dogExerciseQueryOptions";
import type { DogProfile } from "@/entities/dog/api/dogProfileQueryOptions";
import { ThemeController } from "@/hooks/useTheme";
import { routeTree } from "@/routeTree.gen";
import { endpoint } from "@/test/endpoint";
import { createOnboarding } from "@/test/fixtures/onboarding";
import { createPlusSubscription } from "@/test/fixtures/subscription";
import { server } from "@/test/msw";

import {
  sharedDogQueryOptions,
  type DogShare,
  type SharedDog,
} from "./api/shareQueryOptions";

const state = vi.hoisted(() => ({ signedIn: true }));

vi.mock("@/features/auth/lib/auth-client", () => ({
  authClient: {
    getSession: vi.fn(async () => ({
      data: state.signedIn
        ? {
            user: {
              id: "user-1",
              name: "Vojtěch Keder",
              email: "handler@example.com",
              emailVerified: true,
            },
          }
        : null,
      error: null,
    })),
  },
}));

const exercise = (
  id: string,
  name: string,
  lastTraining: SharedDog["disciplines"][number]["goals"][number]["exercises"][number]["lastTraining"] = null,
) => ({ id, name, status: "in_progress" as const, lastTraining });

const shared: SharedDog = {
  viewer: { isOwner: false, dogId: null },
  handler: { name: "Vojtěch Keder" },
  dog: {
    name: "Mája",
    breed: "Retriever",
    birthDate: null,
    avatarVersion: null,
  },
  stats: {
    disciplineCount: 2,
    goalCount: 3,
    completedGoalCount: 1,
    averageRating: 4.1,
  },
  disciplines: [
    {
      id: "d1",
      name: "Obedience",
      goalCount: 2,
      completedGoalCount: 1,
      averageRating: 4.2,
      goals: [
        {
          id: "g1",
          name: "Reliable recall",
          status: "in_progress",
          exercises: [
            exercise("e1", "Recall from 5 m", {
              completedAt: "2026-12-02T10:00:00Z",
              rating: 4,
              successfulAttempts: 4,
              totalAttempts: 5,
              note: "Came straight back.",
            }),
          ],
        },
        {
          id: "g2",
          name: "Heel",
          status: "completed",
          exercises: [exercise("e2", "Heel on lead")],
        },
      ],
    },
    {
      id: "d2",
      name: "Tricks",
      goalCount: 1,
      completedGoalCount: 1,
      averageRating: null,
      goals: [
        {
          id: "g3",
          name: "Spin",
          status: "completed",
          exercises: [exercise("e3", "Spin left")],
        },
      ],
    },
  ],
};

const dog: DogProfile = {
  id: "dog-1",
  name: "Mája",
  breed: "Retriever",
  birthDate: null,
  avatarVersion: null,
  archivedAt: null,
  disciplines: [],
};

const dogShare = endpoint("dogs/dog-1/share");
const sharedDog = endpoint("shared/tok");
const createdShare: DogShare = {
  token: "k7Pq2x",
  createdAt: "2026-12-03T10:00:00Z",
};

function renderRoute(path: string) {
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
  return { user: userEvent.setup(), router };
}

beforeEach(() => {
  vi.clearAllMocks();
  state.signedIn = true;
  dog.archivedAt = null;
  server.use(
    http.get(endpoint("onboarding"), () =>
      HttpResponse.json(createOnboarding({ status: "dismissed" })),
    ),
    http.get(endpoint("users/me/subscription"), () =>
      HttpResponse.json(createPlusSubscription()),
    ),
    http.get(endpoint("users/me/settings"), () =>
      HttpResponse.json({ emailNotificationsEnabled: true }),
    ),
    http.get(endpoint("events"), () => HttpResponse.json([])),
    http.get(endpoint("dogs"), () => HttpResponse.json([dog])),
    http.get(endpoint("dogs/archived"), () => HttpResponse.json([])),
    http.get(endpoint("dogs/dog-1"), () => HttpResponse.json(dog)),
    http.get(dogShare, () => HttpResponse.json({ share: null })),
    http.post(endpoint("shared/tok/visits/opened"), () =>
      HttpResponse.json(true),
    ),
    http.get(sharedDog, () => HttpResponse.json(shared)),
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
afterEach(() => {
  cleanup();
  toast.clear();
  vi.restoreAllMocks();
});

describe("shared dog page", () => {
  it("rejects a malformed share before caching it", async () => {
    server.use(
      http.get(sharedDog, () => HttpResponse.json({ ...shared, viewer: null })),
    );
    const client = new QueryClient();
    const query = sharedDogQueryOptions("tok", undefined);
    await expect(client.fetchQuery(query)).rejects.toBeInstanceOf(ZodError);
    expect(client.getQueryData(query.queryKey)).toBeUndefined();
  });

  it("shows the dog's plan read-only to a visitor without an account", async () => {
    state.signedIn = false;
    renderRoute("/s/tok?lng=en");
    expect(
      await screen.findByRole("heading", { name: "Mája", level: 1 }),
    ).toBeInTheDocument();
    expect(screen.getByText("Shared record · read-only")).toBeInTheDocument();
    expect(screen.getAllByText("Vojtěch Keder").length).toBeGreaterThan(0);
    expect(screen.getByText("4.1 / 5")).toBeInTheDocument();
    expect(
      screen.getByText("Completed goals 1 of 2 · average rating 4.2 / 5"),
    ).toBeInTheDocument();
    // The latest result and the handler's note travel with the exercise.
    const row = screen.getByRole("link", { name: "Recall from 5 m" });
    expect(row).toHaveAttribute("href", "/s/tok/exercises/e1?lng=en");
    expect(within(row).getByText("Came straight back.")).toBeInTheDocument();
    expect(within(row).getByText("4 of 5 successful")).toBeInTheDocument();
    // Completed goals and disciplines start collapsed.
    expect(
      screen.getByRole("button", { name: /Completed goals \(1\)/ }),
    ).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.getByRole("button", { name: /Completed disciplines \(1\)/ }),
    ).toHaveAttribute("aria-expanded", "false");
    expect(
      within(document.querySelector("footer")!).getByRole("link", {
        name: "TrainLoop",
      }),
    ).toHaveAttribute("href", "/signup?lng=en");
    // No app navigation or sign-in menu for a visitor.
    expect(
      screen.queryByRole("link", { name: "Back to the app" }),
    ).not.toBeInTheDocument();
  });

  it("records one open and a signup click without sending viewer data", async () => {
    state.signedIn = false;
    const actions: string[] = [];
    server.use(
      http.post(
        endpoint("shared/tok/visits/:action"),
        async ({ params, request }) => {
          actions.push(String(params.action) + (await request.text()));
          return HttpResponse.json(true);
        },
      ),
    );
    const { user } = renderRoute("/s/tok?lng=en");
    await screen.findByRole("heading", { name: "Mája", level: 1 });
    await waitFor(() => expect(actions).toEqual(["opened"]));
    await user.click(
      within(document.querySelector("footer")!).getByRole("link", {
        name: "TrainLoop",
      }),
    );
    await waitFor(() => expect(actions).toEqual(["opened", "clicked"]));
  });

  it("explains an empty plan", async () => {
    server.use(
      http.get(sharedDog, () =>
        HttpResponse.json({ ...shared, disciplines: [] }),
      ),
    );
    renderRoute("/s/tok?lng=en");
    expect(
      await screen.findByRole("heading", { name: "Mája has no plan yet" }),
    ).toBeInTheDocument();
  });

  it("shows the owner a preview with a way back to sharing", async () => {
    let reads = 0;
    server.use(
      http.get(sharedDog, () => {
        reads += 1;
        return HttpResponse.json({
          ...shared,
          viewer: { isOwner: true, dogId: "dog-1" },
        });
      }),
    );
    renderRoute("/s/tok?lng=en");
    expect(
      await screen.findByText("Preview · this is what the trainer sees"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Manage sharing" }),
    ).toHaveAttribute("href", "/dogs/dog-1?share=true&lng=en");
    expect(
      screen.getByRole("link", { name: "Back to the dog" }),
    ).toBeInTheDocument();
    // Waits for the session, so the visitor view never flashes first.
    expect(reads).toBe(1);
  });

  it("counts one open from the dog to read-only exercise history and back", async () => {
    const exerciseDetail = {
      id: "e1",
      name: "Recall from 5 m",
      procedure: "Reward at your feet.",
      steps: [
        {
          id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
          text: "Put the dog in a stay.",
        },
        { id: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d", text: "Call once." },
      ],
      goal: {
        id: "g1",
        name: "Reliable recall",
        discipline: { id: "d1", name: "Obedience" },
      },
    };
    const detail: z.input<typeof dogExerciseDetailSchema> = {
      dog: { id: "dog-1", name: "Mája", avatarVersion: null, archivedAt: null },
      exercise: {
        ...exerciseDetail,
        assigned: true,
        status: "in_progress",
        goalStatus: "in_progress",
      },
      events: [
        {
          id: "t1",
          kind: "exercise",
          dogId: "dog-1",
          startsAt: "2026-12-02T10:00:00Z",
          completedAt: "2026-12-02T10:15:00Z",
          durationMinutes: 15,
          rating: 4,
          successfulAttempts: 4,
          totalAttempts: 5,
          elapsedSeconds: null,
          note: "Came straight back.",
          paused: false,
          hasVideo: false,
          dog: { id: "dog-1", name: "Mája", avatarVersion: null },
          exercise: exerciseDetail,
        },
      ],
    };
    const opened = vi.fn();
    server.use(
      http.post(endpoint("shared/tok/visits/opened"), () => {
        opened();
        return HttpResponse.json(true);
      }),
      http.get(endpoint("shared/tok/exercises/e1"), () =>
        HttpResponse.json(detail),
      ),
    );
    state.signedIn = false;
    const { user } = renderRoute("/s/tok?lng=en");
    await waitFor(() => expect(opened).toHaveBeenCalledTimes(1));
    await user.click(screen.getByRole("link", { name: "Recall from 5 m" }));
    expect(
      await screen.findByRole("heading", { name: "Recall from 5 m", level: 1 }),
    ).toBeInTheDocument();
    expect(screen.getByText("Reward at your feet.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Steps" })).toBeInTheDocument();
    expect(screen.getByText("Call once.")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "History" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Exercise actions/ }),
    ).not.toBeInTheDocument();
    const back = screen
      .getAllByRole("link", { name: "Mája" })
      .find((link) => link.getAttribute("href") === "/s/tok?lng=en");
    await user.click(back!);
    expect(
      await screen.findByRole("heading", { name: "Mája", level: 1 }),
    ).toBeInTheDocument();
    expect(opened).toHaveBeenCalledTimes(1);
  });

  it("answers a revoked or unknown link with a plain 404", async () => {
    server.use(
      http.get(sharedDog, () =>
        HttpResponse.json({ message: "Not Found" }, { status: 404 }),
      ),
    );
    renderRoute("/s/tok?lng=en");
    expect(
      await screen.findByRole("heading", { name: "Page not found" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("This page doesn't exist or is no longer available."),
    ).toBeInTheDocument();
  });

  it("offers a retry when the page fails to load", async () => {
    server.use(http.get(sharedDog, () => HttpResponse.error(), { once: true }));
    const { user } = renderRoute("/s/tok?lng=en");
    expect(
      await screen.findByRole("heading", {
        name: "The page couldn't be loaded",
      }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("heading", { name: "Mája", level: 1 }),
    ).toBeInTheDocument();
  });
});

describe("sharing a dog", () => {
  it("creates a link, then stops sharing after confirmation", async () => {
    let share: DogShare | null = null;
    server.use(
      http.get(dogShare, () => HttpResponse.json({ share })),
      http.post(dogShare, () => {
        share = createdShare;
        return HttpResponse.json(share, { status: 201 });
      }),
      http.delete(dogShare, () => {
        share = null;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = renderRoute("/dogs/dog-1?lng=en");
    await user.click(await screen.findByRole("button", { name: "Share" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Share Mája's progress",
    });
    // Mája has no goals yet, so the trainer would see an empty page.
    expect(
      within(dialog).getByText("Mája has no plan yet"),
    ).toBeInTheDocument();
    await user.click(
      within(dialog).getByRole("button", { name: "Create link" }),
    );
    const field = await within(dialog).findByLabelText("Link for the trainer");
    expect(field).toHaveValue(`${window.location.host}/s/k7Pq2x`);
    expect(
      within(dialog).getByRole("link", { name: /Open preview/ }),
    ).toHaveAttribute("href", "/s/k7Pq2x?lng=en");
    // Behind the dialog, so outside the accessibility tree for now.
    expect(
      screen.getByRole("button", { name: "Shared by link", hidden: true }),
    ).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("button", { name: "Stop sharing" }),
    );
    const confirm = await screen.findByRole("alertdialog", {
      name: "Stop sharing Mája?",
    });
    await user.click(within(confirm).getByRole("button", { name: "Keep" }));
    expect(within(dialog).getByLabelText("Link for the trainer")).toHaveValue(
      `${window.location.host}/s/k7Pq2x`,
    );

    await user.click(
      await screen.findByRole("button", { name: "Stop sharing" }),
    );
    await user.click(
      within(
        await screen.findByRole("alertdialog", { name: "Stop sharing Mája?" }),
      ).getByRole("button", { name: "Stop sharing" }),
    );
    expect(await screen.findByText("Sharing stopped")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Shared by link" }),
    ).not.toBeInTheDocument();
  });

  it("offers no new link for an archived dog but keeps the existing one", async () => {
    dog.archivedAt = "2026-12-01T10:00:00Z";
    server.use(
      http.get(dogShare, () => HttpResponse.json({ share: createdShare })),
    );
    const { user } = renderRoute("/dogs/dog-1?lng=en");
    await user.click(
      await screen.findByRole("button", { name: "Shared by link" }),
    );
    expect(screen.queryByRole("button", { name: "Share" })).toBeNull();
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText("Mája is archived, but the link still works"),
    ).toBeInTheDocument();
  });

  it("opens from Manage sharing and drops the param on close", async () => {
    const { user, router } = renderRoute("/dogs/dog-1?share=true&lng=en");
    const dialog = await screen.findByRole("dialog", {
      name: "Share Mája's progress",
    });
    // The footer button, not the corner close trigger.
    const [, close] = within(dialog).getAllByRole("button", { name: "Close" });
    await user.click(close!);
    await vi.waitFor(() =>
      expect(router.state.location.search).toEqual({ lng: "en" }),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens no dialog for an archived dog without a link", async () => {
    dog.archivedAt = "2026-12-01T10:00:00Z";
    renderRoute("/dogs/dog-1?share=true&lng=en");
    expect(
      await screen.findByRole("heading", { name: "Mája" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
