import { toast } from "@heroui/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createStore, Provider } from "jotai";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  clickerAtom,
  type ClickerSession,
} from "@/entities/clicker/atoms/clickerAtom";
import { endpoint } from "@/test/endpoint";
import { createScheduledExercise } from "@/test/fixtures/events";
import { createPlusSubscription } from "@/test/fixtures/subscription";
import { server } from "@/test/msw";

import { Clicker } from "@/features/clicker/components/Clicker";
import { ScheduledExerciseDialog } from "@/features/events/components/ScheduledExerciseDialog";

// Unlike Clicker.test.tsx, this renders the real review dialog to cover how
// closing it hands control back to the clicker.
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => (
    <a href="/">{children}</a>
  ),
}));
vi.mock("@/features/auth/hooks/useSession", () => ({
  useSession: () => ({ user: { id: "user-a" }, isPending: false }),
}));
vi.mock("@/features/clicker/lib/feedback", () => ({
  clickerFeedback: vi.fn(),
}));

const review = (): ClickerSession => ({
  userId: "user-a",
  startedAt: 1_000,
  attempts: Array<boolean>(84).fill(true),
  elapsedSeconds: 226,
  view: "review",
  event: createScheduledExercise(),
});

function setup() {
  const store = createStore();
  store.set(clickerAtom, review());
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <Provider store={store}>
        <Clicker ScheduledExerciseDialog={ScheduledExerciseDialog} />
      </Provider>
    </QueryClientProvider>,
  );
  return { user: userEvent.setup(), store };
}

beforeEach(() => {
  toast.clear();
  server.use(
    http.get(endpoint("users/me/subscription"), () =>
      HttpResponse.json(createPlusSubscription()),
    ),
    http.get(endpoint("dogs/dog-a/sessions/event-a/videos"), () =>
      HttpResponse.json([]),
    ),
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  toast.clear();
});

describe("clicker review dialog", () => {
  it("returns to the clicker when closed without deleting the result", async () => {
    const { user } = setup();
    expect(screen.getByText("84 of 84")).toBeInTheDocument();

    await user.keyboard("{Escape}");

    expect(
      await screen.findByRole("button", { name: /CLICK/ }),
    ).toBeInTheDocument();
  });

  it("stays closed after the result was deleted, and Undo brings the review back", async () => {
    const success = vi.spyOn(toast, "success");
    const { user, store } = setup();

    await user.click(screen.getByRole("button", { name: "Delete result" }));
    await user.keyboard("{Escape}");

    expect(store.get(clickerAtom)).toBeNull();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /CLICK/ })).toBeNull();

    const undo = success.mock.calls.at(-1)?.[1]?.actionProps?.onPress;
    expect(undo).toBeTypeOf("function");
    act(() => undo?.({} as never));

    expect(await screen.findByText("84 of 84")).toBeInTheDocument();
    expect(store.get(clickerAtom)).toMatchObject({
      view: "review",
      attempts: Array<boolean>(84).fill(true),
    });
  });

  it("keeps the recorded attempts after rescheduling from the review", async () => {
    server.use(
      http.patch(endpoint("events/event-a/schedule"), () =>
        HttpResponse.json(createScheduledExercise()),
      ),
    );
    const { user, store } = setup();

    await user.click(screen.getByRole("button", { name: "Training actions" }));
    await user.click(
      await screen.findByRole("menuitem", { name: "Edit schedule" }),
    );
    fireEvent.change(screen.getByLabelText("Date"), {
      target: { value: "2099-02-03" },
    });
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(
      await screen.findByRole("button", { name: /CLICK/ }),
    ).toBeInTheDocument();
    expect(store.get(clickerAtom)).toMatchObject({
      attempts: Array<boolean>(84).fill(true),
    });
  });
});
