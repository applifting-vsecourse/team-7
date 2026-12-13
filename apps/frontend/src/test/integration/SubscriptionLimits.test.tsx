import { Button, toast } from "@heroui/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider, useAtomValue } from "jotai";
import { delay, http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";

import { addDogDialogOpenAtom } from "@/entities/dog/atoms/addDogDialogOpenAtom";
import type { Subscription } from "@/entities/subscription/api/subscriptionQueryOptions";
import { subscriptionQueryOptions } from "@/entities/subscription/api/subscriptionQueryOptions";
import { usePlusOffer } from "@/entities/subscription/hooks/useSubscription";
import { endpoint } from "@/test/endpoint";
import { createFreeSubscription } from "@/test/fixtures/subscription";
import { createExerciseVideo } from "@/test/fixtures/videos";
import { server } from "@/test/msw";

import { AddDogButton } from "@/features/dogs/components/AddDogButton";
import { ExerciseVideos } from "@/features/events/videos/components/ExerciseVideos";
import { SubscriptionDialogs } from "@/features/subscription/components/SubscriptionDialogs";

vi.mock("@/features/auth/hooks/useSession", () => ({
  useSession: () => ({ user: { id: "owner" } }),
}));

let subscription: Subscription;
const onContinue = vi.fn();
const onDismiss = vi.fn();
const update = vi.fn();
const chooseDog = vi.fn();
const reconcileGoals = vi.fn();
let choicePausedGoals: number;
let hasSavedVideo: boolean;
const playback = vi.fn();
const subscriptionPath = endpoint("users/me/subscription");
const choicesPath = endpoint("users/me/subscription/dog-choices");

function Trigger() {
  const offer = usePlusOffer();
  return (
    <Button
      onPress={() =>
        offer({
          reason: "dogs",
          onSuccess: onContinue,
          onDismiss: onDismiss,
        })
      }
    >
      Add dog
    </Button>
  );
}
function AddDogProbe() {
  return useAtomValue(addDogDialogOpenAtom) ? <p>add dog form</p> : null;
}
function setup({
  videos = false,
  addDog = false,
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
} = {}) {
  return {
    ...render(
      <Provider>
        <QueryClientProvider client={client}>
          <Trigger />
          {addDog && (
            <>
              <AddDogButton />
              <AddDogProbe />
            </>
          )}
          {videos && (
            <ExerciseVideos
              dogId="a"
              sessionId="s"
              tileHasVideo={false}
              onBusyChange={() => {}}
            />
          )}
          <SubscriptionDialogs />
        </QueryClientProvider>
      </Provider>,
    ),
    client,
    user: userEvent.setup(),
  };
}

describe("subscription UI boundaries", () => {
  beforeEach(() => {
    subscription = createFreeSubscription({ activeDogId: "a" });
    hasSavedVideo = true;
    choicePausedGoals = 0;
    vi.clearAllMocks();
    server.use(
      http.get(subscriptionPath, () => HttpResponse.json(subscription)),
      http.get(choicesPath, () =>
        HttpResponse.json([
          {
            id: "a",
            name: "Alpha",
            breed: null,
            avatarVersion: null,
            unfinishedGoals: 2,
          },
          {
            id: "b",
            name: "Beta",
            breed: null,
            avatarVersion: null,
            unfinishedGoals: 1,
          },
        ]),
      ),
      http.post<never, { billingPeriod?: string }>(
        subscriptionPath,
        async ({ request }) => {
          const body = await request.json();
          update(body);
          subscription = {
            ...subscription,
            status: "trial",
            isPlus: true,
            trialUsed: true,
            billingPeriod:
              body?.billingPeriod === "monthly" ? "monthly" : "yearly",
            trialEndsAt: "2099-12-01T00:00:00Z",
          };
          return HttpResponse.json(subscription);
        },
      ),
      http.post<never, { dogId: string }>(
        endpoint("users/me/subscription/active-dog"),
        async ({ request }) => {
          const body = await request.json();
          chooseDog(body);
          subscription = {
            ...subscription,
            needsDogChoice: false,
            activeDogId: body.dogId,
          };
          return HttpResponse.json({
            ...subscription,
            pausedGoals: choicePausedGoals,
          });
        },
      ),
      http.post(endpoint("users/me/subscription/reconcile-goals"), () => {
        reconcileGoals();
        const pausedGoals = subscription.goals;
        subscription = { ...subscription, goals: 0 };
        return HttpResponse.json({ ...subscription, pausedGoals });
      }),
      http.get(endpoint("dogs/a/sessions/s/videos"), () =>
        HttpResponse.json(hasSavedVideo ? [createExerciseVideo("v1")] : []),
      ),
      http.delete(endpoint("dogs/a/sessions/s/videos/v1"), () => {
        hasSavedVideo = false;
        return new HttpResponse(null, { status: 202 });
      }),
      http.get(endpoint("dogs/a/sessions/s/videos/v1/playback"), () => {
        playback();
        return HttpResponse.error();
      }),
    );
  });
  it("rejects a malformed successful response before caching it", async () => {
    server.use(
      http.get(subscriptionPath, () =>
        HttpResponse.json({ ...subscription, dogLimit: "1" }),
      ),
    );
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const query = subscriptionQueryOptions("owner");
    await expect(client.fetchQuery(query)).rejects.toBeInstanceOf(ZodError);
    expect(client.getQueryData(query.queryKey)).toBeUndefined();
  });

  it.for([
    ["error", "Could not load your dogs."],
    ["offline", "Could not load your dogs."],
    ["empty", "You have no dog to choose."],
  ] as const)(
    "explains a %s dog list in the active-dog choice",
    async ([choices, text]) => {
      server.use(
        http.get(choicesPath, () => {
          if (choices === "offline") return HttpResponse.error();
          if (choices === "error") {
            return HttpResponse.json(
              { message: "Internal server error" },
              { status: 500 },
            );
          }
          return HttpResponse.json([]);
        }),
      );
      subscription = {
        ...subscription,
        needsDogChoice: true,
        activeDogId: null,
        dogs: 2,
      };
      setup();
      const dialog = await screen.findByRole("dialog");
      expect(await within(dialog).findByText(text)).toBeVisible();
      expect(
        within(dialog).getByRole("button", { name: "Confirm selection" }),
      ).toBeDisabled();
    },
  );
  it("keeps cached data when the first active dog appears, but clears it when the active dog changes", async () => {
    subscription = { ...subscription, activeDogId: null, dogs: 0 };
    const { client } = setup();
    const key = subscriptionQueryOptions("owner").queryKey;
    await waitFor(() => expect(client.getQueryData(key)).toBeDefined());
    client.setQueryData(["dogs", "owner"], [{ id: "a" }]);

    subscription = { ...subscription, activeDogId: "a", dogs: 1 };
    await client.refetchQueries({ queryKey: key });
    await waitFor(() =>
      expect(client.getQueryData(key)).toMatchObject({ activeDogId: "a" }),
    );
    expect(client.getQueryData(["dogs", "owner"])).toEqual([{ id: "a" }]);

    subscription = { ...subscription, activeDogId: "b" };
    await client.refetchQueries({ queryKey: key });
    await waitFor(() =>
      expect(client.getQueryData(["dogs", "owner"])).toBeUndefined(),
    );
  });
  it("tells the handler once when Free paused their goals and refetches the plans", async () => {
    const info = vi.spyOn(toast, "info");
    subscription = { ...subscription, goals: 4 };
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    client.setQueryData(["dogProfiles", "owner"], { stale: false });
    setup({ client });

    await waitFor(() =>
      expect(info).toHaveBeenCalledWith(
        "The Free plan allows at most 2 goals in progress, so we paused all of them. Resume the ones you want to train.",
      ),
    );
    expect(client.getQueryState(["dogProfiles", "owner"])?.isInvalidated).toBe(
      true,
    );
    expect(info).toHaveBeenCalledTimes(1);
    expect(reconcileGoals).toHaveBeenCalledOnce();
    info.mockRestore();
  });
  it("never shows the video lock while the plan is still loading", async () => {
    server.use(
      http.get(subscriptionPath, async () => {
        await delay("infinite");
        return HttpResponse.json(subscription);
      }),
    );
    setup({ videos: true });
    expect(await screen.findByText("Loading videos…")).toBeVisible();
    expect(
      screen.queryByText("Exercise videos with Plus"),
    ).not.toBeInTheDocument();
  });
  it("opens the add-dog form below the limit without offering Plus", async () => {
    subscription = { ...subscription, dogs: 0 };
    const { user, client } = setup({ addDog: true });
    await waitFor(() =>
      expect(
        client.getQueryData(subscriptionQueryOptions("owner").queryKey),
      ).toBeDefined(),
    );
    // The first "Add dog" button is the offer trigger; the second is the sidebar one.
    const [, sidebarButton] = screen.getAllByRole("button", {
      name: "Add dog",
    });
    await user.click(sidebarButton!);
    expect(await screen.findByText("add dog form")).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
  it("disables adding a dog for Plus at its dog limit instead of offering Plus", async () => {
    subscription = {
      ...subscription,
      status: "active",
      isPlus: true,
      dogs: 5,
      dogLimit: 5,
      goalLimit: null,
    };
    setup({ addDog: true });
    expect(
      await screen.findByText(
        "You have the maximum of 5 dogs. Archive one to make room.",
      ),
    ).toBeVisible();
    const buttons = screen.getAllByRole("button", { name: "Add dog" });
    expect(buttons.at(-1)).toBeDisabled();
  });
  it("keeps the offer open with an alert when the mock payment is declined", async () => {
    subscription = { ...subscription, trialUsed: true };
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "Add dog" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("button", { name: "Continue to payment" }),
    );
    await user.click(
      within(dialog).getByRole("radio", { name: "Declined payment" }),
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Confirm mock payment" }),
    );
    expect(within(dialog).getByText("Payment declined")).toBeVisible();
    expect(update).not.toHaveBeenCalled();
    expect(onContinue).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: "Not now" }));
    expect(onDismiss).toHaveBeenCalledOnce();
  });
  it("offers a card-free trial with the selected plan and continues the original action", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "Add dog" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Up to 5 dogs with Plus")).toBeVisible();
    expect(
      within(dialog).getByText(
        "Free plan dog limit: 1. With Plus you can have up to 5.",
      ),
    ).toBeVisible();
    await user.click(
      within(dialog).getByRole("radio", { name: "Monthly · CZK 69" }),
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Try 14 days free" }),
    );
    await waitFor(() => expect(onContinue).toHaveBeenCalledOnce());
    expect(onDismiss).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith({
      action: "trial",
      billingPeriod: "monthly",
    });
  });
  it("keeps saved videos deletable but not playable after Plus ends", async () => {
    const { user } = setup({ videos: true });
    expect(await screen.findByText("Exercise videos with Plus")).toBeVisible();
    expect(
      await screen.findByRole("button", { name: "Play video 1" }),
    ).toBeDisabled();
    expect(
      screen.getByText(
        "You can delete saved videos. Playing them requires Plus.",
      ),
    ).toBeVisible();
    expect(playback).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Remove video 1" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Remove video 1" }),
      ).not.toBeInTheDocument(),
    );
    await user.click(screen.getByRole("button", { name: "Try Plus" }));
    expect(
      within(await screen.findByRole("dialog")).getByText(
        "Exercise videos with Plus",
      ),
    ).toBeVisible();
  });
  it("requires a choice after remount and reports goals paused by the choice", async () => {
    const info = vi.spyOn(toast, "info");
    choicePausedGoals = 4;
    subscription = {
      ...subscription,
      needsDogChoice: true,
      activeDogId: null,
      dogs: 2,
      trialUsed: true,
    };
    const first = setup();
    let dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).queryByRole("button", { name: "Close" }),
    ).not.toBeInTheDocument();
    await first.user.keyboard("{Escape}");
    expect(dialog).toBeVisible();
    first.unmount();
    const second = setup();
    dialog = await screen.findByRole("dialog");
    await second.user.click(
      within(dialog).getByRole("button", { name: "Confirm selection" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Choose one dog.",
    );
    await second.user.click(
      within(dialog).getByRole("radio", { name: "Beta" }),
    );
    await second.user.click(
      within(dialog).getByRole("button", { name: "Confirm selection" }),
    );
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(chooseDog).toHaveBeenCalledWith({ dogId: "b" });
    expect(info).toHaveBeenCalledExactlyOnceWith(
      "The Free plan allows at most 2 goals in progress, so we paused all of them. Resume the ones you want to train.",
    );
    info.mockRestore();
  });
  it("clears cached dog details on downgrade before refetching restricted data", async () => {
    subscription = { ...subscription, isPlus: true, status: "active" };
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    client.setQueryData(["dogProfiles", "owner", "b"], { private: "data" });
    setup({ client });
    await waitFor(() =>
      expect(
        client.getQueryData(subscriptionQueryOptions("owner").queryKey),
      ).toMatchObject({ isPlus: true }),
    );
    subscription = { ...subscription, isPlus: false, status: "free" };
    await client.invalidateQueries({
      queryKey: subscriptionQueryOptions("owner").queryKey,
    });
    await waitFor(() =>
      expect(
        client.getQueryData(["dogProfiles", "owner", "b"]),
      ).toBeUndefined(),
    );
  });
});
