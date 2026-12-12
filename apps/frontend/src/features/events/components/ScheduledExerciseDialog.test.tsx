import { toast } from "@heroui/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createStore, Provider } from "jotai";
import { HTTPError } from "ky";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  clickerAtom,
  type ClickerSession,
} from "@/entities/clicker/atoms/clickerAtom";
import type { ScheduledEvent } from "@/entities/event/api/eventsQueryOptions";
import { createPlusSubscription } from "@/test/fixtures/subscription";

import { checkedExerciseStepsAtom } from "@/features/events/atoms/checkedExerciseStepsAtom";
import type * as VideoUpload from "@/features/events/videos/lib/videoUpload";

import { ScheduledExerciseDialog } from "./ScheduledExerciseDialog";

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    params,
    children,
    className,
  }: {
    params: { dogId: string; exerciseId: string };
    children: React.ReactNode;
    className?: string;
  }) => (
    <a
      href={`/dogs/${params.dogId}/exercises/${params.exerciseId}`}
      className={className}
    >
      {children}
    </a>
  ),
}));

const state = vi.hoisted(() => ({
  patch: vi.fn<(path: string, options?: unknown) => Promise<unknown>>(
    async () => ({}),
  ),
  post: vi.fn<(path: string, options?: unknown) => Promise<unknown>>(
    async () => ({}),
  ),
  remove: vi.fn<
    (path: string, options?: unknown) => Promise<{ token: string }>
  >(async () => ({ token: "undo-token" })),
  validateVideo: vi.fn<(file: File) => Promise<void>>(async () => {}),
  user: { id: "user-a" } as { id: string } | undefined,
}));
vi.mock("@/features/auth/hooks/useSession", () => ({
  useSession: () => ({ user: state.user }),
}));
vi.mock("@/features/events/videos/lib/videoUpload", async (importOriginal) => ({
  ...(await importOriginal<typeof VideoUpload>()),
  validateVideo: state.validateVideo,
}));
vi.mock("@/lib/api-client", () => ({
  api: {
    get: (path: string) => ({
      json: async () =>
        path === "users/me/subscription" ? createPlusSubscription() : [],
    }),
    patch: (path: string, options?: unknown) => ({
      json: () => state.patch(path, options),
    }),
    post: (path: string, options?: unknown) =>
      path.endsWith("reopen")
        ? { json: async () => ({ token: "undo-token" }) }
        : state.post(path, options),
    delete: (path: string, options?: unknown) => ({
      json: () => state.remove(path, options),
    }),
  },
}));
const event: ScheduledEvent = {
  id: "event-a",
  kind: "exercise",
  dogId: "dog-a",
  startsAt: "2099-01-02T08:00:00Z",
  durationMinutes: 10,
  rating: null,
  note: null,
  completedAt: null,
  paused: false,
  hasVideo: false,
  dog: { id: "dog-a", name: "Mája", avatarVersion: null },
  exercise: {
    id: "e1",
    name: "Recall",
    procedure: "Call once and reward.",
    goal: {
      id: "g1",
      name: "Reliable recall",
      discipline: { id: "d1", name: "Obedience" },
    },
  },
};
function testQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
}
function setup(value = event) {
  const close = vi.fn();
  const rendered = render(
    <QueryClientProvider client={testQueryClient()}>
      <ScheduledExerciseDialog event={value} onClose={close} />
    </QueryClientProvider>,
  );
  return { user: userEvent.setup(), close, ...rendered };
}
beforeEach(() => {
  vi.clearAllMocks();
  state.post.mockReset().mockResolvedValue({});
  toast.clear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  toast.clear();
});

describe("scheduled exercise dialog", () => {
  it("saves measured attempts together with the required rating", async () => {
    const { user } = setup({
      ...event,
      successfulAttempts: 7,
      totalAttempts: 10,
      elapsedSeconds: 272,
    });
    expect(screen.getByText("7 of 10")).toBeInTheDocument();
    expect(screen.getByText("04:32")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Mark as completed" }),
    ).toBeDisabled();
    await user.click(screen.getByRole("radio", { name: "4 out of 5 stars" }));
    await user.click(screen.getByRole("button", { name: "Mark as completed" }));
    await waitFor(() =>
      expect(state.patch).toHaveBeenCalledWith("events/event-a/result", {
        json: {
          rating: 4,
          note: "",
          successfulAttempts: 7,
          totalAttempts: 10,
          elapsedSeconds: 272,
        },
      }),
    );
  });
  it("clears a measured result without deleting the scheduled exercise", async () => {
    const { user } = setup({
      ...event,
      successfulAttempts: 7,
      totalAttempts: 10,
      elapsedSeconds: 272,
    });
    await user.click(screen.getByRole("button", { name: "Delete result" }));
    expect(screen.queryByText("7 of 10")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Start exercise" }),
    ).toBeEnabled();
    await user.click(screen.getByRole("radio", { name: "4 out of 5 stars" }));
    await user.click(screen.getByRole("button", { name: "Mark as completed" }));
    await waitFor(() =>
      expect(state.patch).toHaveBeenCalledWith("events/event-a/result", {
        json: {
          rating: 4,
          note: "",
          successfulAttempts: null,
          totalAttempts: null,
          elapsedSeconds: null,
        },
      }),
    );
    expect(state.remove).not.toHaveBeenCalled();
  });
  describe("reviewing a clicker result", () => {
    const measurement = {
      successfulAttempts: 84,
      totalAttempts: 84,
      elapsedSeconds: 226,
    };

    function setupReview() {
      const store = createStore();
      const review: ClickerSession = {
        event,
        userId: "user-a",
        startedAt: 1_000,
        attempts: Array<boolean>(84).fill(true),
        elapsedSeconds: 226,
        view: "review",
      };
      store.set(clickerAtom, review);
      const close = vi.fn();
      render(
        <QueryClientProvider client={testQueryClient()}>
          <Provider store={store}>
            <ScheduledExerciseDialog
              event={event}
              initialMeasurement={measurement}
              onClose={close}
            />
          </Provider>
        </QueryClientProvider>,
      );
      return { user: userEvent.setup(), store, close };
    }

    it("discards the clicker session when the result was deleted before closing", async () => {
      const { user, store, close } = setupReview();
      await user.click(screen.getByRole("button", { name: "Delete result" }));
      await user.keyboard("{Escape}");
      expect(close).toHaveBeenCalledOnce();
      expect(store.get(clickerAtom)).toBeNull();
    });

    it("keeps the clicker session with the draft when closed without deleting", async () => {
      const { user, store, close } = setupReview();
      await user.click(screen.getByRole("radio", { name: "4 out of 5 stars" }));
      await user.keyboard("{Escape}");
      expect(close).toHaveBeenCalledOnce();
      expect(store.get(clickerAtom)).toMatchObject({
        view: "review",
        attempts: Array<boolean>(84).fill(true),
        resultDraft: { rating: 4 },
      });
    });

    it("keeps the clicker session when the deletion was undone", async () => {
      const success = vi.spyOn(toast, "success");
      const { user, store } = setupReview();
      await user.click(screen.getByRole("button", { name: "Delete result" }));
      const undo = success.mock.calls.at(-1)?.[1]?.actionProps?.onPress;
      expect(undo).toBeTypeOf("function");
      act(() => undo?.({} as never));
      expect(screen.getByText("84 of 84")).toBeInTheDocument();
      await user.keyboard("{Escape}");
      expect(store.get(clickerAtom)).toMatchObject({ view: "review" });
    });
  });

  it("uploads a video before completion and prevents closing or submitting during upload", async () => {
    let finishUpload!: () => void;
    state.post.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finishUpload = resolve;
        }),
    );
    const { user, close } = setup();
    await user.click(screen.getByRole("radio", { name: "4 out of 5 stars" }));
    const complete = screen.getByRole("button", { name: "Mark as completed" });
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Upload video" }),
      ).toBeEnabled(),
    );
    const file = new File(["video"], "clip.mp4", { type: "video/mp4" });
    fireEvent.change(
      screen.getByLabelText("Upload video", { selector: "input" }),
      {
        target: { files: [file] },
      },
    );
    await screen.findByText("Uploading…");
    expect(state.validateVideo).toHaveBeenCalledWith(file);
    expect(state.post).toHaveBeenCalledWith(
      "dogs/dog-a/sessions/event-a/videos",
      {
        body: expect.any(FormData) as FormData,
        timeout: 120_000,
      },
    );
    expect(complete).toBeDisabled();
    for (const cancel of screen.getAllByRole("button", { name: "Cancel" })) {
      expect(cancel).toBeDisabled();
    }
    await user.keyboard("{Escape}");
    fireEvent.submit(complete.closest("form")!);
    expect(close).not.toHaveBeenCalled();
    expect(state.patch).not.toHaveBeenCalled();
    finishUpload();
    await waitFor(() => expect(complete).toBeEnabled());
    await user.click(complete);
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(state.patch).toHaveBeenCalledWith("events/event-a/result", {
      json: { rating: 4, note: "" },
    });
  });
  it("requires a rating, saves the note and completes the exercise", async () => {
    const { user, close } = setup();
    expect(
      screen.getByRole("button", { name: "Mark as completed" }),
    ).toBeDisabled();
    await user.click(screen.getByRole("radio", { name: "4 out of 5 stars" }));
    await user.type(screen.getByLabelText("Note"), "Good recall");
    await user.click(screen.getByRole("button", { name: "Mark as completed" }));
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(state.patch).toHaveBeenCalledWith("events/event-a/result", {
      json: { rating: 4, note: "Good recall" },
    });
  });
  it("preserves unsaved result edits while rescheduling and rejects past dates", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("radio", { name: "3 out of 5 stars" }));
    await user.type(screen.getByLabelText("Note"), "Keep draft");
    await user.click(screen.getByRole("button", { name: "Training actions" }));
    await user.click(
      await screen.findByRole("menuitem", { name: "Edit schedule" }),
    );
    expect(
      screen.queryByRole("region", { name: "Videos" }),
    ).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Date"), {
      target: { value: "2000-01-01" },
    });
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(
      await screen.findByText("Choose today or a future date."),
    ).toBeInTheDocument();
    expect(state.patch).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("region", { name: "Videos" })).toBeInTheDocument();
    expect(screen.getByLabelText("Note")).toHaveValue("Keep draft");
    expect(
      screen.getByRole("radio", { name: "3 out of 5 stars" }),
    ).toBeChecked();
  });
  it("saves a new schedule using local date and time", async () => {
    const { user, close } = setup();
    await user.click(screen.getByRole("button", { name: "Training actions" }));
    await user.click(
      await screen.findByRole("menuitem", { name: "Edit schedule" }),
    );
    fireEvent.change(screen.getByLabelText("Date"), {
      target: { value: "2099-02-03" },
    });
    fireEvent.change(screen.getByLabelText("Start"), {
      target: { value: "18:30" },
    });
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(state.patch).toHaveBeenCalledWith("events/event-a/schedule", {
      json: {
        startsAt: new Date("2099-02-03T18:30").toISOString(),
        durationMinutes: 10,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
    });
  });
  it("explains a move onto a time that already has the same exercise", async () => {
    // The api client copies the response's `code` onto the error.
    state.patch.mockRejectedValueOnce(
      Object.assign(
        new HTTPError(
          new Response(null, { status: 409 }),
          new Request("http://localhost/api/events/event-a/schedule"),
          {} as never,
        ),
        { subscriptionCode: "duplicateTime" },
      ),
    );
    const { user, close } = setup();
    await user.click(screen.getByRole("button", { name: "Training actions" }));
    await user.click(
      await screen.findByRole("menuitem", { name: "Edit schedule" }),
    );
    fireEvent.change(screen.getByLabelText("Date"), {
      target: { value: "2099-02-03" },
    });
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This dog already has this exercise planned at that time.",
    );
    expect(close).not.toHaveBeenCalled();
  });
  it("allows a missed session to be rescheduled", async () => {
    const { user, close } = setup({
      ...event,
      startsAt: "2000-01-02T08:00:00Z",
    });
    await user.click(screen.getByRole("button", { name: "Training actions" }));
    await user.click(
      await screen.findByRole("menuitem", { name: "Edit schedule" }),
    );
    fireEvent.change(screen.getByLabelText("Date"), {
      target: { value: "2099-02-03" },
    });
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(state.patch.mock.calls[0]?.[1]).toMatchObject({
      json: { startsAt: "2099-02-03T08:00:00.000Z" },
    });
  });
  it("only shows the clicker measurement of a completed training", () => {
    render(
      <QueryClientProvider client={testQueryClient()}>
        <ScheduledExerciseDialog
          event={{ ...event, completedAt: "2026-10-22T08:00:00Z", rating: 5 }}
          initialMeasurement={{
            successfulAttempts: 7,
            totalAttempts: 10,
            elapsedSeconds: 720,
          }}
          onClose={vi.fn()}
        />
      </QueryClientProvider>,
    );
    expect(screen.getByText("7 of 10")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Delete result" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Start again" }),
    ).not.toBeInTheDocument();
  });
  it("shows the completion date used by the calendar", () => {
    const completedAt = "2026-10-22T08:00:00Z";
    setup({ ...event, completedAt, rating: 5 });
    expect(document.querySelector("time")).toHaveAttribute(
      "datetime",
      "2026-10-22",
    );
  });
  it("edits completed results and offers reopening instead of rescheduling", async () => {
    const { user } = setup({
      ...event,
      rating: 5,
      note: "Previous note",
      completedAt: "2026-10-22T08:00Z",
    });
    expect(screen.getByLabelText("Note")).toHaveValue("Previous note");
    expect(screen.getByRole("button", { name: "Save changes" })).toBeEnabled();
    expect(
      screen.getByRole("link", { name: "Exercise details" }),
    ).toHaveAttribute("href", "/dogs/dog-a/exercises/e1");
    await user.click(screen.getByRole("button", { name: "Training actions" }));
    expect(
      await screen.findByRole("menuitem", { name: "Return to planned" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("menuitem", { name: "Edit schedule" }),
    ).not.toBeInTheDocument();
  });
  it("deletes and can undo after the dialog unmounts", async () => {
    const success = vi.spyOn(toast, "success");
    const { user, close, unmount } = setup();
    await user.click(screen.getByRole("button", { name: "Training actions" }));
    await user.click(
      await screen.findByRole("menuitem", { name: "Delete exercise" }),
    );
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    const undoAction = success.mock.calls.find(
      ([message]) => message === "Training deleted.",
    )?.[1]?.actionProps?.onPress;
    expect(undoAction).toBeTypeOf("function");
    unmount();
    undoAction?.({} as never);
    await waitFor(() =>
      expect(state.post).toHaveBeenCalledWith("events/event-a/undo", {
        json: { token: "undo-token" },
      }),
    );
    await waitFor(() =>
      expect(success).toHaveBeenCalledWith("Training restored."),
    );
  });
  it("shows a terminal error without another Undo action when undo fails", async () => {
    const success = vi.spyOn(toast, "success");
    const danger = vi.spyOn(toast, "danger");
    state.post.mockRejectedValueOnce(new Error("409 stale token"));
    const { user, close } = setup();
    await user.click(screen.getByRole("button", { name: "Training actions" }));
    await user.click(
      await screen.findByRole("menuitem", { name: "Delete exercise" }),
    );
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    const undoAction = success.mock.calls.find(
      ([message]) => message === "Training deleted.",
    )?.[1]?.actionProps?.onPress;
    expect(undoAction).toBeTypeOf("function");
    undoAction?.({} as never);
    await waitFor(() => expect(danger).toHaveBeenCalledOnce());
    expect(danger.mock.calls[0]).toHaveLength(1);
    expect(success).toHaveBeenCalledTimes(1);
    expect(state.post).toHaveBeenCalledTimes(1);
  });
  it("retains values and allows retry after a failed save", async () => {
    state.patch.mockRejectedValueOnce(new Error("offline"));
    const { user, close } = setup();
    await user.click(screen.getByRole("radio", { name: "4 out of 5 stars" }));
    await user.type(screen.getByLabelText("Note"), "Keep me");
    await user.click(screen.getByRole("button", { name: "Mark as completed" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not save",
    );
    expect(screen.getByLabelText("Note")).toHaveValue("Keep me");
    expect(close).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Mark as completed" }));
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
  });
  it("shows the exercise description with its line breaks", () => {
    setup({
      ...event,
      exercise: { ...event.exercise!, procedure: "Sit the dog.\nCall once." },
    });
    const section = screen.getByRole("region", {
      name: "Exercise description",
    });
    expect(
      within(section).getByText("Sit the dog.\nCall once.", {
        normalizer: (text) => text,
      }),
    ).toBeVisible();
    // A description that fits needs no toggle.
    expect(
      screen.queryByRole("button", { name: "Show full description" }),
    ).not.toBeInTheDocument();
  });
  it("hides the description section when the exercise has none", () => {
    setup({ ...event, exercise: { ...event.exercise!, procedure: null } });
    expect(
      screen.queryByRole("region", { name: "Exercise description" }),
    ).not.toBeInTheDocument();
  });
  it("collapses a long description and expands it on request", async () => {
    vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockReturnValue(240);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(96);
    const { user } = setup();
    const toggle = screen.getByRole("button", {
      name: "Show full description",
    });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await user.click(toggle);
    expect(screen.getByRole("button", { name: "Show less" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await user.click(screen.getByRole("button", { name: "Show less" }));
    expect(
      screen.getByRole("button", { name: "Show full description" }),
    ).toHaveAttribute("aria-expanded", "false");
  });
});

describe("lesson with a trainer (Figma L5–L10)", () => {
  const lesson: ScheduledEvent = { ...event, kind: "lesson", exercise: null };
  it("is completed without stars, rating or note", async () => {
    const { user, close } = setup(lesson);
    expect(
      screen.getByRole("heading", { name: "Session with a trainer" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Rating")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Note")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Mark as completed" }));
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(state.patch).toHaveBeenCalledWith("events/event-a/result", {
      json: {},
    });
  });
  it("only closes once completed and offers to return it to planned", async () => {
    const { user, close } = setup({
      ...lesson,
      completedAt: "2099-01-02T08:00:00Z",
    });
    expect(
      screen.queryByRole("button", { name: "Mark as completed" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Exercise details/ }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Training actions" }));
    expect(
      await screen.findByRole("menuitem", { name: "Return to planned" }),
    ).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(close).toHaveBeenCalled();
  });
});

describe("recurring exercise scopes", () => {
  const recurring: ScheduledEvent = {
    ...event,
    seriesId: "series-a",
    seriesRemainingCount: 8,
    series: {
      days: [1, 3],
      endType: "date",
      weeks: 4,
      until: "2099-02-02",
      timeZone: "Pacific/Auckland",
    },
  };
  it("asks for scope after a time change and preserves the rule for a single exception", async () => {
    const { user, close } = setup(recurring);
    await user.click(screen.getByRole("button", { name: "Training actions" }));
    await user.click(
      await screen.findByRole("menuitem", { name: "Edit schedule" }),
    );
    fireEvent.change(screen.getByLabelText("Start"), {
      target: { value: "18:30" },
    });
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(
      await screen.findByRole("radio", { name: "Only this exercise" }),
    ).toBeChecked();
    expect(state.patch).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(state.patch).toHaveBeenCalledWith("events/event-a/schedule", {
      json: {
        startsAt: new Date("2099-01-02T18:30").toISOString(),
        durationMinutes: 10,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        scope: "single",
      },
    });
  });
  it("requires a scope choice before deleting a series occurrence", async () => {
    const { user } = setup(recurring);
    await user.click(screen.getByRole("button", { name: "Training actions" }));
    await user.click(
      await screen.findByRole("menuitem", { name: "Delete exercise" }),
    );
    expect(
      await screen.findByRole("radio", { name: "Only this exercise" }),
    ).toBeChecked();
    expect(state.remove).not.toHaveBeenCalled();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await user.click(
      screen.getByRole("radio", { name: "This and all following" }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Earlier and completed exercises",
    );
    await user.click(screen.getByRole("button", { name: "Delete exercise" }));
    await waitFor(() =>
      expect(state.remove).toHaveBeenCalledWith("events/event-a", {
        searchParams: { scope: "following" },
      }),
    );
  });
  it("reschedules one missed occurrence beyond the end of its unchanged series", async () => {
    const { user, close } = setup({
      ...recurring,
      startsAt: "2000-01-02T08:00:00Z",
      series: { ...recurring.series!, until: "2000-02-02" },
    });
    await user.click(screen.getByRole("button", { name: "Training actions" }));
    await user.click(
      await screen.findByRole("menuitem", { name: "Edit schedule" }),
    );
    fireEvent.change(screen.getByLabelText("Date"), {
      target: { value: "2099-02-03" },
    });
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(
      await screen.findByRole("radio", { name: "Only this exercise" }),
    ).toBeChecked();
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(state.patch.mock.calls[0]?.[1]).toMatchObject({
      json: { scope: "single", startsAt: "2099-02-03T08:00:00.000Z" },
    });
  });
  it("previews a weekday change within the original four week series end", async () => {
    const { user } = setup({
      ...recurring,
      startsAt: "2099-01-26T08:00:00Z",
      series: { ...recurring.series!, endType: "weeks", until: "2099-01-31" },
    });
    await user.click(screen.getByRole("button", { name: "Training actions" }));
    await user.click(
      await screen.findByRole("menuitem", { name: "Edit schedule" }),
    );
    await user.click(
      screen.getByRole("button", { name: "Fri", pressed: false }),
    );
    expect(
      screen.getByRole("button", { name: "Save 3 exercises" }),
    ).toBeVisible();
    expect(
      screen.getByText(/^Applies to this and 2 following exercises/),
    ).toBeVisible();
  });
});

describe("calendar exercise steps", () => {
  const steps = [
    { id: "f383d1a2-c606-4a11-8af1-fb0e995b2341", text: "Call once." },
    { id: "f383d1a2-c606-4a11-8af1-fb0e995b2342", text: "Reward." },
  ];
  const training = { ...event, exercise: { ...event.exercise!, steps } };
  const mount = (value: ScheduledEvent, store = createStore()) => ({
    store,
    ...render(
      <QueryClientProvider client={testQueryClient()}>
        <Provider store={store}>
          <ScheduledExerciseDialog event={value} onClose={() => {}} />
        </Provider>
      </QueryClientProvider>,
    ),
  });

  beforeEach(() => localStorage.removeItem("trainloop:exercise-steps"));

  it("stores checks per scheduled exercise and retains surviving IDs after edits and reordering", async () => {
    const user = userEvent.setup();
    const { store, unmount } = mount(training);
    await user.click(screen.getByRole("checkbox", { name: "Call once." }));
    expect(
      within(screen.getByRole("region", { name: "Steps" })).getByRole("status"),
    ).toHaveTextContent("1 of 2");
    expect(screen.getByText("Call once.")).toHaveClass("line-through");
    expect(store.get(checkedExerciseStepsAtom)["user-a:event-a"]).toEqual([
      steps[0]!.id,
    ]);
    unmount();
    const reopened = mount({
      ...training,
      exercise: {
        ...training.exercise,
        steps: [steps[1]!, { ...steps[0]!, text: "Call once, clearly." }],
      },
    });
    expect(
      screen.getByRole("checkbox", { name: "Call once, clearly." }),
    ).toBeChecked();
    reopened.unmount();
    mount({ ...training, id: "event-b" });
    expect(
      screen.getByRole("checkbox", { name: "Call once." }),
    ).not.toBeChecked();
    expect(
      within(screen.getByRole("region", { name: "Steps" })).getByRole("status"),
    ).toHaveTextContent("0 of 2");
  });

  it.each([
    ["completed", { completedAt: "2099-01-02T08:10:00Z", rating: 4 }],
    ["past unfinished", { startsAt: "2000-01-02T08:00:00Z" }],
  ])("shows %s steps as a plain numbered list", (_label, overrides) => {
    mount({ ...training, ...overrides });
    expect(screen.getByText("Call once.")).toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: "Steps" })).queryByRole(
        "status",
      ),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("list")).toBeInTheDocument();
  });

  it("shows steps without checkboxes until the session is loaded", () => {
    state.user = undefined;
    try {
      mount(training);
      expect(screen.getByText("Call once.")).toBeInTheDocument();
      expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    } finally {
      state.user = { id: "user-a" };
    }
  });

  it("omits the section when the exercise has no steps", () => {
    mount(event);
    expect(
      screen.queryByRole("heading", { name: "Steps" }),
    ).not.toBeInTheDocument();
  });
});
