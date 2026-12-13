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
import { ZodError } from "zod";

import type { DogProfile } from "@/entities/dog/api/dogProfileQueryOptions";
import { archivedDogsQueryOptions } from "@/entities/dog/api/dogsQueryOptions";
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

const archivedDog: DogProfile = {
  id: "dog-1",
  name: "Mája",
  breed: "Retriever",
  birthDate: null,
  avatarVersion: null,
  archivedAt: "2026-11-03T10:00:00.000Z",
  disciplines: [],
};

const subscriptionPath = endpoint("users/me/subscription");
const archivePath = endpoint("dogs/archived");
const profilePath = endpoint("dogs/dog-1");
const restorePath = endpoint("dogs/dog-1/restore");
const subscriptionErrorMessage =
  "This action requires Plus or an active dog selection";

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
  return router;
}

let archived: boolean;

beforeEach(() => {
  vi.clearAllMocks();
  archived = true;
  const activeDog = { ...archivedDog, archivedAt: null };
  server.use(
    http.get(subscriptionPath, () =>
      HttpResponse.json(createPlusSubscription()),
    ),
    http.get(endpoint("events"), () => HttpResponse.json([])),
    http.get(endpoint("dogs/:dogId/share"), () =>
      HttpResponse.json({ share: null }),
    ),
    http.get(endpoint("onboarding"), () =>
      HttpResponse.json(createOnboarding({ status: "dismissed" })),
    ),
    http.get(endpoint("dogs"), () =>
      HttpResponse.json(archived ? [] : [activeDog]),
    ),
    http.get(archivePath, () =>
      HttpResponse.json(archived ? [archivedDog] : []),
    ),
    http.get(profilePath, () =>
      HttpResponse.json(archived ? archivedDog : activeDog),
    ),
    http.post(restorePath, () => {
      archived = false;
      return HttpResponse.json(activeDog);
    }),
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
  // The toast queue is global and outlives each test's render.
  toast.clear();
  vi.restoreAllMocks();
});

describe("dog archive", () => {
  it("rejects a malformed archived dogs list without caching it", async () => {
    server.use(
      http.get(archivePath, () => HttpResponse.json([{ id: "dog-1" }])),
    );
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const query = archivedDogsQueryOptions("user-1");
    await expect(client.fetchQuery(query)).rejects.toBeInstanceOf(ZodError);
    expect(client.getQueryData(query.queryKey)).toBeUndefined();
  });

  it("lists archived dogs and restores one without leaving the page", async () => {
    const router = renderRoute("/dogs/archive?lng=en");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Dog archive" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("link", { name: "Archive (1)" }),
    ).toBeInTheDocument();
    const card = (await screen.findByRole("link", { name: "Mája" })).closest(
      "article",
    );
    expect(card).not.toBeNull();
    expect(
      within(card as HTMLElement).getByText(/Retriever · Archived on/),
    ).toBeInTheDocument();

    await userEvent.click(
      within(card as HTMLElement).getByRole("button", { name: "Restore" }),
    );

    expect(await screen.findByText("Mája is back")).toBeInTheDocument();
    expect(await screen.findByText("The archive is empty")).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.queryByRole("link", { name: /Archive \(/ }),
      ).not.toBeInTheDocument(),
    );
    expect(router.state.location.pathname).toBe("/dogs/archive");
  });

  it("shows an empty state when the archive is opened by URL with no dogs", async () => {
    server.use(http.get(archivePath, () => HttpResponse.json([])));
    renderRoute("/dogs/archive?lng=en");

    expect(await screen.findByText("The archive is empty")).toBeInTheDocument();
    expect(
      screen.queryByText(/Archived dogs don't appear/),
    ).not.toBeInTheDocument();
  });

  it("shows an archived dog read-only and restores it in place", async () => {
    const router = renderRoute("/dogs/dog-1?lng=en");

    expect(
      await screen.findByText("Mája is in the archive"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
    expect(
      screen.queryByRole("button", { name: /Assign discipline/ }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Change photo for Mája" }),
    ).toBeNull();
    // Of the dog actions, only deleting stays available.
    await userEvent.click(
      screen.getByRole("button", { name: "More dog actions" }),
    );
    const menu = await screen.findByRole("menu");
    expect(
      within(menu)
        .getAllByRole("menuitem")
        .map((item) => item.textContent),
    ).toEqual([expect.stringContaining("Delete")]);
    await userEvent.keyboard("{Escape}");

    await userEvent.click(screen.getByRole("button", { name: "Restore" }));

    expect(await screen.findByText("Mája is back")).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByText("Mája is in the archive")).toBeNull(),
    );
    expect(
      await screen.findByRole("button", { name: "Edit" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/dogs/dog-1");
  });

  it("opens an archived dog's discipline without any way to change it", async () => {
    const discipline = createDisciplineDetail();
    discipline.goals[0]!.exercises[0]!.dogCount = 1;
    server.use(
      http.get(profilePath, () =>
        HttpResponse.json({
          ...archivedDog,
          disciplines: [
            {
              id: "d1",
              name: "Obedience",
              description: null,
              goalCount: 1,
              completedGoalCount: 0,
              exerciseCount: 1,
              averageRating: null,
              lastTrainingAt: null,
              exerciseTraining: [],
            },
          ],
        }),
      ),
    );
    server.use(
      http.get(endpoint("disciplines/d1"), () => HttpResponse.json(discipline)),
    );
    server.use(
      http.get(endpoint("dogs/dog-1/disciplines/d1/selection"), () =>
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
    renderRoute("/dogs/dog-1/disciplines/d1?lng=en");

    expect(
      await screen.findByRole("link", { name: /Recall from play/ }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add goal" })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "More discipline actions" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Mark as completed" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "More actions for goal Recall" }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: "Assign" })).toBeNull();
    // Goals the dog doesn't train only offer assigning, so they're hidden.
    expect(screen.queryByText("Stay")).toBeNull();
  });

  it("on Free shows an archived dog locked, with restore and delete instead of a Plus offer", async () => {
    const user = userEvent.setup();
    server.use(
      http.get(subscriptionPath, () =>
        HttpResponse.json(
          createPlusSubscription({
            status: "free",
            isPlus: false,
            paidUntil: null,
            dogs: 0,
            dogLimit: 1,
            goalLimit: 2,
          }),
        ),
      ),
    );
    server.use(
      http.get(profilePath, () =>
        archived
          ? HttpResponse.json(
              { message: subscriptionErrorMessage, code: "dogArchived" },
              { status: 403 },
            )
          : HttpResponse.json({ ...archivedDog, archivedAt: null }),
      ),
    );
    renderRoute("/dogs/dog-1");

    expect(
      await screen.findByRole("heading", { name: "Mája is archived" }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Delete dog" })).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Renew Plus" }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Restore" }));
    expect(await screen.findByText("Mája is back")).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Edit" })).toBeVisible();
  });

  it("keeps the add-dog form when the dog limit offers Plus, then saves after the trial", async () => {
    const user = userEvent.setup();
    let plus = false;
    server.use(
      http.get(subscriptionPath, () =>
        HttpResponse.json(
          plus
            ? createPlusSubscription({ status: "trial", dogs: 0 })
            : createPlusSubscription({
                status: "free",
                isPlus: false,
                paidUntil: null,
                trialUsed: false,
                dogs: 0,
                dogLimit: 1,
                goalLimit: 2,
              }),
        ),
      ),
    );
    const rex = { ...archivedDog, id: "dog-2", name: "Rex", archivedAt: null };
    const addDogRequest = vi.fn();
    let added = false;
    server.use(
      http.get(endpoint("dogs/dog-2"), () => HttpResponse.json(rex)),
      http.get(endpoint("dogs"), () => HttpResponse.json(added ? [rex] : [])),
      http.post(subscriptionPath, () => {
        plus = true;
        return HttpResponse.json(
          createPlusSubscription({ status: "trial", dogs: 0 }),
        );
      }),
      http.post(endpoint("dogs"), async ({ request }) => {
        addDogRequest(await request.json());
        if (!plus) {
          return HttpResponse.json(
            { message: subscriptionErrorMessage, code: "dogLimit" },
            { status: 403 },
          );
        }
        added = true;
        return HttpResponse.json(rex, { status: 201 });
      }),
    );
    renderRoute("/dogs/archive");

    const [addDog] = await screen.findAllByRole("button", { name: "Add dog" });
    await user.click(addDog!);
    const form = await screen.findByRole("dialog");
    await user.type(within(form).getByLabelText("Name"), "Rex");
    await user.click(within(form).getByRole("button", { name: "Add dog" }));

    await user.click(
      await screen.findByRole("button", { name: "Try 14 days free" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Rex", level: 1 }),
    ).toBeVisible();
    expect(addDogRequest).toHaveBeenCalledTimes(2);
    expect(addDogRequest).toHaveBeenNthCalledWith(2, { name: "Rex" });
  });

  it("disables archiving the Free active dog while other dogs exist", async () => {
    const user = userEvent.setup();
    server.use(
      http.get(subscriptionPath, () =>
        HttpResponse.json(
          createPlusSubscription({
            status: "free",
            isPlus: false,
            paidUntil: null,
            activeDogId: "dog-1",
            dogs: 2,
            dogLimit: 1,
            goalLimit: 2,
          }),
        ),
      ),
    );
    server.use(
      http.get(profilePath, () =>
        HttpResponse.json({ ...archivedDog, archivedAt: null }),
      ),
    );
    renderRoute("/dogs/dog-1");

    await user.click(
      await screen.findByRole("button", { name: "More dog actions" }),
    );
    const archive = await screen.findByRole("menuitem", { name: /Archive/ });
    expect(archive).toHaveAttribute("aria-disabled", "true");
    expect(archive).toHaveTextContent(
      "This is the dog you train with on Free. You can archive it with Plus.",
    );
  });

  it("explains a Free archived dog that is missing from the archive instead of loading forever", async () => {
    server.use(
      http.get(subscriptionPath, () =>
        HttpResponse.json(
          createPlusSubscription({
            status: "free",
            isPlus: false,
            paidUntil: null,
            dogs: 0,
            dogLimit: 1,
            goalLimit: 2,
          }),
        ),
      ),
    );
    server.use(http.get(archivePath, () => HttpResponse.json([])));
    server.use(
      http.get(profilePath, () =>
        HttpResponse.json(
          { message: subscriptionErrorMessage, code: "dogArchived" },
          { status: 403 },
        ),
      ),
    );
    renderRoute("/dogs/dog-1");
    expect(
      await screen.findByText("The dog doesn't exist or was deleted."),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
  });
});
