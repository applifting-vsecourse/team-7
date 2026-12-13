import type { ComponentProps } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createStore, Provider } from "jotai";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ZodError, type z } from "zod";

import type { dogSchema } from "@/entities/dog/api/dogsQueryOptions";
import { addDogDialogOpenAtom } from "@/entities/dog/atoms/addDogDialogOpenAtom";
import { selectedDogIdsAtom } from "@/entities/dog/atoms/selectedDogIdsAtom";
import {
  eventsKey,
  planningExercisesQueryOptions,
  type planningExerciseSchema,
} from "@/entities/event/api/eventsQueryOptions";
import { endpoint } from "@/test/endpoint";
import { server } from "@/test/msw";

import { ScheduleExerciseDialog } from "./ScheduleExerciseDialog";

const scheduleExercises = vi.fn<(body: unknown) => void>();
const scheduleLesson = vi.fn<(body: unknown) => void>();
const exercisesPath = endpoint("events/dogs/:dogId/exercises");
const dogs = [
  { id: "dog-a", name: "Mája", breed: "Retriever" },
  { id: "dog-b", name: "Quido" },
] satisfies z.input<typeof dogSchema>[];
const recall = {
  id: "e1",
  name: "Recall",
  goalId: "g1",
  goalName: "Reliable recall",
  goalStatus: "in_progress",
  status: "in_progress",
  disciplineId: "d1",
  disciplineName: "Obedience",
} satisfies z.input<typeof planningExerciseSchema>;
const exercises = [recall, { ...recall, id: "e2", name: "Stay" }];

vi.mock("@/features/auth/hooks/useSession", () => ({
  useSession: () => ({ user: { id: "user-a" } }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  server.use(
    http.get(endpoint("dogs"), () => HttpResponse.json(dogs)),
    http.get(exercisesPath, () => HttpResponse.json(exercises)),
    http.post(endpoint("events"), async ({ request }) => {
      scheduleExercises(await request.json());
      return HttpResponse.json([], { status: 201 });
    }),
    http.post(endpoint("events/lessons"), async ({ request }) => {
      scheduleLesson(await request.json());
      return HttpResponse.json({ id: "lesson-1" }, { status: 201 });
    }),
  );
});
afterEach(cleanup);

function setup(
  selected: string[] | null = ["dog-b"],
  props: Partial<ComponentProps<typeof ScheduleExerciseDialog>> = {},
) {
  const store = createStore();
  store.set(selectedDogIdsAtom, selected);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const close = vi.fn();
  const invalidate = vi.spyOn(client, "invalidateQueries");
  render(
    <Provider store={store}>
      <QueryClientProvider client={client}>
        <ScheduleExerciseDialog
          date={new Date(2099, 9, 25)}
          onClose={close}
          {...props}
        />
      </QueryClientProvider>
    </Provider>,
  );
  return { user: userEvent.setup(), close, invalidate, store };
}

describe("exercise planning dialog", () => {
  it("rejects malformed planning exercises before caching them", async () => {
    server.use(
      http.get(exercisesPath, () =>
        HttpResponse.json([{ ...recall, name: null }]),
      ),
    );
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const query = planningExercisesQueryOptions("user-a", "dog-a");
    await expect(client.fetchQuery(query)).rejects.toBeInstanceOf(ZodError);
    expect(client.getQueryData(query.queryKey)).toBeUndefined();
  });

  it("selects a dog, exercises and times, retains edits when going back, and saves", async () => {
    const { user, close, invalidate, store } = setup();
    await user.click(await screen.findByRole("radio", { name: /Mája/ }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.click(
      await screen.findByRole("checkbox", { name: "Reliable recall" }),
    );
    expect(screen.getByRole("checkbox", { name: "Recall" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Stay" })).toBeChecked();
    await user.click(screen.getByRole("checkbox", { name: "Stay" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    fireEvent.change(screen.getByLabelText("Start"), {
      target: { value: "18:30" },
    });
    await user.click(
      screen.getByRole("button", { name: "Back to previous step" }),
    );
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByLabelText("Start")).toHaveValue("18:30");
    await user.click(
      screen.getByRole("button", { name: "Schedule 1 exercises" }),
    );
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(scheduleExercises).toHaveBeenCalledWith({
      dogId: "dog-a",
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      exercises: [
        {
          exerciseId: "e1",
          startsAt: new Date("2099-10-25T18:30").toISOString(),
          durationMinutes: 10,
        },
      ],
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: eventsKey("user-a") });
    expect(store.get(selectedDogIdsAtom)).toEqual(["dog-b"]);
  });
  it("plans all repeated occurrences and sends the weekly rule", async () => {
    const { user, close } = setup();
    await user.click(await screen.findByRole("radio", { name: /Mája/ }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.click(await screen.findByRole("checkbox", { name: "Recall" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.click(screen.getByRole("switch", { name: "Repeat" }));
    expect(
      screen.getByRole("textbox", { name: "Number of weeks" }),
    ).toHaveValue("4");
    expect(
      screen.getByRole("button", { name: "Sun", pressed: true }),
    ).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Schedule 4 exercises" }),
    );
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(scheduleExercises).toHaveBeenCalledWith({
      dogId: "dog-a",
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      exercises: [
        {
          exerciseId: "e1",
          startsAt: new Date("2099-10-25T07:15").toISOString(),
          durationMinutes: 10,
          repeat: { days: [7], endType: "weeks", weeks: 4 },
        },
      ],
    });
  });
  it("keeps the schedule count useful while a repeat rule is invalid", async () => {
    const { user } = setup();
    await user.click(await screen.findByRole("radio", { name: /Mája/ }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.click(await screen.findByRole("checkbox", { name: "Recall" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.click(screen.getByRole("switch", { name: "Repeat" }));
    await user.click(
      screen.getByRole("button", { name: "Sun", pressed: true }),
    );
    await user.click(
      screen.getByRole("button", { name: "Schedule 1 exercises" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Choose at least one day.",
    );
    expect(scheduleExercises).not.toHaveBeenCalled();
  });
  it.each([null, [], ["dog-a", "dog-b"]])(
    "preserves the dog filter %j after scheduling",
    async (selection) => {
      const { user, close, store } = setup(selection);
      await user.click(await screen.findByRole("radio", { name: /Mája/ }));
      await user.click(screen.getByRole("button", { name: "Continue" }));
      await user.click(await screen.findByRole("checkbox", { name: "Recall" }));
      await user.click(screen.getByRole("button", { name: "Continue" }));
      await user.click(
        screen.getByRole("button", { name: "Schedule 1 exercises" }),
      );
      await waitFor(() => expect(close).toHaveBeenCalledOnce());
      expect(store.get(selectedDogIdsAtom)).toEqual(selection);
    },
  );
  it("shows selection validation and clears exercises when the dog changes", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Choose a dog");
    await user.click(await screen.findByRole("radio", { name: /Mája/ }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.click(await screen.findByRole("checkbox", { name: "Recall" }));
    await user.click(
      screen.getByRole("button", { name: "Back to previous step" }),
    );
    await user.click(screen.getByRole("radio", { name: "Quido" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Choose at least one exercise",
    );
    expect(scheduleExercises).not.toHaveBeenCalled();
  });
  it("lists paused goals and exercises read-only and collapsed", async () => {
    const exercise = {
      disciplineId: "d1",
      disciplineName: "Obedience",
    };
    const extra = [
      {
        ...exercise,
        id: "e3",
        name: "Distance recall",
        status: "paused",
        goalId: "g1",
        goalName: "Reliable recall",
        goalStatus: "in_progress",
      },
      {
        ...exercise,
        id: "e4",
        name: "Heel walk",
        status: "in_progress",
        goalId: "g2",
        goalName: "Loose leash",
        goalStatus: "paused",
      },
    ] satisfies z.input<typeof planningExerciseSchema>[];
    server.use(
      http.get(exercisesPath, () =>
        HttpResponse.json([...exercises, ...extra]),
      ),
    );
    const { user } = setup();
    await user.click(await screen.findByRole("radio", { name: /Mája/ }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    const pausedExercises = await screen.findByRole("button", {
      name: "Paused exercises (1)",
    });
    const pausedGoals = screen.getByRole("button", {
      name: "Paused goals (1)",
    });
    expect(pausedExercises).toHaveAttribute("aria-expanded", "false");
    expect(pausedGoals).toHaveAttribute("aria-expanded", "false");
    await user.click(pausedExercises);
    await user.click(pausedGoals);
    expect(await screen.findByText("Distance recall")).toBeVisible();
    expect(await screen.findByText("Loose leash")).toBeVisible();
    expect(screen.queryByText("Heel walk")).not.toBeInTheDocument();
    for (const name of ["Distance recall", "Loose leash"]) {
      expect(screen.queryByRole("checkbox", { name })).not.toBeInTheDocument();
    }
    expect(screen.getAllByRole("checkbox")).toHaveLength(3);
  });
  it("starts at the exercises with the given discipline first and the only one expanded", async () => {
    const extra = [
      {
        id: "e3",
        name: "Weave",
        goalId: "g2",
        goalName: "Slalom",
        goalStatus: "in_progress",
        status: "in_progress",
        disciplineId: "d2",
        disciplineName: "Agility",
      },
    ] satisfies z.input<typeof planningExerciseSchema>[];
    server.use(
      http.get(exercisesPath, () =>
        HttpResponse.json([...exercises, ...extra]),
      ),
    );
    setup(null, { initialDogId: "dog-a", initialDisciplineId: "d2" });
    const [agility, obedience] = await screen.findAllByRole("button", {
      name: /^(Agility|Obedience)$/,
    });
    expect(agility).toHaveTextContent("Agility");
    expect(agility).toHaveAttribute("aria-expanded", "true");
    expect(obedience).toHaveTextContent("Obedience");
    expect(obedience).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByText("Step 2 of 3 · Exercises")).toBeInTheDocument();
  });
});

describe("lesson with a trainer (Figma L1–L3)", () => {
  it("schedules a dog, date, start and length in two steps", async () => {
    const { user, close, invalidate } = setup();
    await user.click(screen.getByRole("tab", { name: "With a trainer" }));
    expect(screen.getByText("Step 1 of 2 · Dog")).toBeInTheDocument();
    await user.click(await screen.findByRole("radio", { name: /Mája/ }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByText("Step 2 of 2 · Time")).toBeInTheDocument();
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Start")).toHaveValue("17:00");
    await user.click(screen.getByRole("button", { name: "Schedule" }));
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(scheduleLesson).toHaveBeenCalledWith({
      dogId: "dog-a",
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      startsAt: new Date("2099-10-25T17:00").toISOString(),
      durationMinutes: 60,
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: eventsKey("user-a"),
    });
  });
  it("keeps the dog when switching back to an own exercise in three steps", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("tab", { name: "With a trainer" }));
    await user.click(await screen.findByRole("radio", { name: /Mája/ }));
    await user.click(screen.getByRole("tab", { name: "Own" }));
    expect(screen.getByText("Step 1 of 3 · Dog")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Mája/ })).toBeChecked();
  });
  it("does not show an earlier exercise conflict while planning a lesson", async () => {
    server.use(
      http.post(endpoint("events"), () =>
        HttpResponse.json(
          {
            message:
              "This dog already has this exercise scheduled at that time",
            code: "duplicateTime",
          },
          { status: 409 },
        ),
      ),
    );
    const { user } = setup();
    await user.click(await screen.findByRole("radio", { name: /Mája/ }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.click(await screen.findByRole("checkbox", { name: "Recall" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.click(
      screen.getByRole("button", { name: "Schedule 1 exercises" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "already has this exercise",
    );
    const back = () =>
      user.click(screen.getByRole("button", { name: "Back to previous step" }));
    await back();
    await back();
    await user.click(screen.getByRole("tab", { name: "With a trainer" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByText("Step 2 of 2 · Time")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
  it("offers to add a dog when there is none", async () => {
    server.use(http.get(endpoint("dogs"), () => HttpResponse.json([])));
    const { user, close, store } = setup();
    await user.click(await screen.findByRole("button", { name: "Add dog" }));
    expect(close).toHaveBeenCalledOnce();
    expect(store.get(addDogDialogOpenAtom)).toBe(true);
  });
});
