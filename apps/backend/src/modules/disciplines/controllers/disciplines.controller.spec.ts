import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  libraryDisciplineSelect,
  libraryGoalSelect,
  libraryExerciseSelect,
} from "@/core/prisma/library.select";
import { PrismaService } from "@/core/prisma/prisma.service";
import { trainingHistory } from "@/modules/disciplines/domain/training-history";
import { DisciplinesService } from "@/modules/disciplines/services/disciplines.service";
import { getSessionFromRequest } from "@/shared/auth/utils/get-session-from-request";
import { UNDO_WINDOW_MS } from "@/shared/domain/undo-window";
import { DisciplinesController } from "./disciplines.controller";
import { ExercisesController } from "./exercises.controller";
import { GoalsController } from "./goals.controller";

vi.mock("@/shared/auth/providers/better-auth.provider", async () => {
  const { Inject } = await import("@nestjs/common");
  return { InjectBetterAuth: Inject("BetterAuth") };
});
vi.mock("@/shared/auth/utils/get-session-from-request", () => ({
  getSessionFromRequest: vi.fn(),
}));

describe("discipline library API", () => {
  let app: INestApplication;
  let url: string;
  const getSession = vi.mocked(getSessionFromRequest);
  const prisma = {
    $transaction: vi.fn(),
    $queryRaw: vi.fn(),
    discipline: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      updateManyAndReturn: vi.fn(),
      deleteMany: vi.fn(),
    },
    goal: {
      findFirst: vi.fn(),
      create: vi.fn(),
      updateManyAndReturn: vi.fn(),
      deleteMany: vi.fn(),
    },
    exercise: {
      aggregate: vi.fn(),
      create: vi.fn(),
      updateMany: vi.fn(),
      updateManyAndReturn: vi.fn(),
      deleteMany: vi.fn(),
    },
    scheduledExercise: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      deleteMany: vi.fn(),
    },
    dogGoal: { findFirst: vi.fn() },
    dogExercise: { findFirst: vi.fn() },
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [
        DisciplinesController,
        GoalsController,
        ExercisesController,
      ],
      providers: [
        DisciplinesService,
        { provide: PrismaService, useValue: prisma },
        { provide: "BetterAuth", useValue: {} },
      ],
    }).compile();

    app = module.createNestApplication();
    app.setGlobalPrefix("api");
    await app.listen(0, "127.0.0.1");
    url = `${await app.getUrl()}/api`;
  });

  beforeEach(() => {
    vi.resetAllMocks();
    getSession.mockResolvedValue({
      user: { id: "user-a", role: "user", emailVerified: true },
    } as NonNullable<Awaited<ReturnType<typeof getSessionFromRequest>>>);
    prisma.$transaction.mockImplementation(async (action) => action(prisma));
    prisma.scheduledExercise.findMany.mockResolvedValue([]);
  });

  afterAll(async () => {
    await app?.close();
  });

  function request(method: string, path: string, body?: unknown) {
    return fetch(`${url}${path}`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  it("rejects unauthenticated requests without querying", async () => {
    getSession.mockResolvedValue(null);

    const response = await request("GET", "/disciplines");

    expect(response.status).toBe(401);
    expect(prisma.discipline.findMany).not.toHaveBeenCalled();
  });

  it("lists the user's disciplines with counts and distinct dogs", async () => {
    const dog = { id: "dog-a", name: "Mája" };
    prisma.discipline.findMany.mockResolvedValue([
      {
        id: "d1",
        name: "Poslušnost",
        description: null,
        goals: [
          { _count: { exercises: 2 }, dogs: [{ dog }] },
          { _count: { exercises: 3 }, dogs: [{ dog }] },
        ],
      },
    ]);

    const response = await request("GET", "/disciplines?userId=user-b");

    expect(await response.json()).toEqual([
      {
        id: "d1",
        name: "Poslušnost",
        description: null,
        goalCount: 2,
        exerciseCount: 5,
        dogs: [dog],
      },
    ]);
    expect(prisma.discipline.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "user-a" } }),
    );
  });

  it("leaves archived dogs out of the library's dog lists", async () => {
    const activeOnly = { dog: { archivedAt: null } };
    prisma.discipline.findMany.mockResolvedValue([]);
    await request("GET", "/disciplines");
    expect(prisma.discipline.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: {
          goals: expect.objectContaining({
            select: expect.objectContaining({
              dogs: expect.objectContaining({ where: activeOnly }),
            }),
          }),
        },
      }),
    );

    prisma.discipline.findFirst.mockResolvedValue(null);
    await request("GET", "/disciplines/d1");
    expect(prisma.discipline.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        include: {
          goals: expect.objectContaining({
            include: expect.objectContaining({
              dogs: expect.objectContaining({ where: activeOnly }),
            }),
          }),
        },
      }),
    );
  });

  it("creates a discipline for the session user with trimmed text", async () => {
    prisma.discipline.create.mockImplementation(({ data, select }) =>
      Promise.resolve(
        Object.fromEntries(
          Object.entries({ id: "d1", ...data }).filter(([key]) => select[key]),
        ),
      ),
    );

    const response = await request("POST", "/disciplines", {
      name: "  Agility ",
      description: "   ",
    });

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      id: "d1",
      name: "Agility",
      description: null,
    });
    expect(prisma.discipline.create).toHaveBeenCalledWith({
      select: libraryDisciplineSelect,
      data: { name: "Agility", description: null, userId: "user-a" },
    });
  });

  it("stores a catalog category, clears it with null and keeps it when omitted", async () => {
    prisma.discipline.create.mockImplementation(({ data, select }) =>
      Promise.resolve(
        Object.fromEntries(
          Object.entries({ id: "d1", ...data }).filter(([key]) => select[key]),
        ),
      ),
    );
    prisma.discipline.updateManyAndReturn.mockResolvedValue([{ id: "d1" }]);

    await request("POST", "/disciplines", {
      name: "Agility",
      category: "agility-sports",
    });
    await request("PATCH", "/disciplines/d1", { name: "A", category: null });
    await request("PATCH", "/disciplines/d1", { name: "A" });

    expect(prisma.discipline.create).toHaveBeenCalledWith({
      select: libraryDisciplineSelect,
      data: expect.objectContaining({ category: "agility-sports" }),
    });
    const updates = prisma.discipline.updateManyAndReturn.mock.calls;
    expect(updates[0]![0].data).toHaveProperty("category", null);
    expect(updates[1]![0].data.category).toBeUndefined();
  });

  it("returns category and catalog key in the list and detail", async () => {
    const row = {
      id: "d1",
      name: "Agility",
      description: null,
      category: "agility-sports",
      catalogKey: "agility",
      goals: [],
    };
    prisma.discipline.findMany.mockResolvedValue([row]);
    prisma.discipline.findFirst.mockResolvedValue(row);

    const [summary] = await (await request("GET", "/disciplines")).json();
    const detail = await (await request("GET", "/disciplines/d1")).json();

    for (const body of [summary, detail]) {
      expect(body).toMatchObject({
        category: "agility-sports",
        catalogKey: "agility",
      });
    }
  });

  it.each([
    { name: "   " },
    { name: "x".repeat(101) },
    { name: "Agility", userId: "user-b" },
    { name: "Agility", category: "unknown" },
    { name: "Agility", catalogKey: "agility" },
  ])("rejects invalid discipline input %o", async (body) => {
    const response = await request("POST", "/disciplines", body);

    expect(response.status).toBe(400);
    expect(prisma.discipline.create).not.toHaveBeenCalled();
  });

  it("aggregates per-dog goal progress in the detail", async () => {
    const dog = { id: "dog-a", name: "Mája" };
    prisma.discipline.findFirst.mockResolvedValue({
      id: "d1",
      name: "Poslušnost",
      description: null,
      goals: [
        {
          id: "g1",
          name: "Přivolání",
          criterion: null,
          exercises: [
            { id: "e1", name: "Z 5 m", procedure: null, _count: { dogs: 1 } },
          ],
          dogs: [{ dog, status: "completed", _count: { exercises: 1 } }],
        },
        {
          id: "g2",
          name: "Chůze u nohy",
          criterion: null,
          exercises: [],
          dogs: [{ dog, status: "in_progress", _count: { exercises: 0 } }],
        },
      ],
    });

    const response = await request("GET", "/disciplines/d1");
    const detail = await response.json();

    expect(detail.dogs).toEqual([
      { ...dog, goalCount: 2, completedGoalCount: 1, exerciseCount: 1 },
    ]);
    expect(detail.goals[0].exercises).toEqual([
      { id: "e1", name: "Z 5 m", procedure: null, steps: [], dogCount: 1 },
    ]);
  });

  it("hides dogs locked on Free but counts them in delete warnings", async () => {
    Object.assign(access, { isPlus: false, activeDogId: "dog-a" });
    const active = { id: "dog-a", name: "Mája" };
    const locked = { id: "dog-b", name: "Rex" };
    prisma.discipline.findFirst.mockResolvedValue({
      id: "d1",
      name: "Poslušnost",
      description: null,
      goals: [
        {
          id: "g1",
          name: "Přivolání",
          criterion: null,
          exercises: [
            { id: "e1", name: "Z 5 m", procedure: null, _count: { dogs: 2 } },
          ],
          dogs: [
            { dog: active, status: "in_progress", _count: { exercises: 1 } },
            { dog: locked, status: "in_progress", _count: { exercises: 1 } },
          ],
        },
      ],
    });
    try {
      const detail = await (await request("GET", "/disciplines/d1")).json();

      expect(detail.dogs.map(({ id }: { id: string }) => id)).toEqual([
        "dog-a",
      ]);
      expect(detail.dogCount).toBe(2);
      expect(detail.goals[0]).toMatchObject({ dogs: [active], dogCount: 2 });
      expect(detail.goals[0].exercises[0].dogCount).toBe(2);
    } finally {
      Object.assign(access, { isPlus: true, activeDogId: null });
    }
  });

  it("returns 404 for a discipline the user does not own", async () => {
    prisma.discipline.findFirst.mockResolvedValue(null);

    const response = await request("GET", "/disciplines/foreign");

    expect(response.status).toBe(404);
    expect(prisma.discipline.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "foreign", userId: "user-a" } }),
    );
  });

  it("does not add a goal to another user's discipline", async () => {
    prisma.discipline.findFirst.mockResolvedValue(null);

    const response = await request("POST", "/disciplines/foreign/goals", {
      name: "Slalom",
    });

    expect(response.status).toBe(404);
    expect(prisma.goal.create).not.toHaveBeenCalled();
  });

  it("scopes goal and exercise writes to the owner", async () => {
    prisma.goal.updateManyAndReturn.mockResolvedValue([]);
    prisma.exercise.deleteMany.mockResolvedValue({ count: 0 });

    const goal = await request("PATCH", "/goals/g1", { name: "Slalom" });
    const exercise = await request("DELETE", "/exercises/e1");

    expect(goal.status).toBe(404);
    expect(prisma.goal.updateManyAndReturn).toHaveBeenCalledWith({
      select: libraryGoalSelect,
      where: { id: "g1", discipline: { userId: "user-a" } },
      data: { name: "Slalom", criterion: null },
    });
    expect(exercise.status).toBe(404);
    expect(prisma.exercise.deleteMany).toHaveBeenCalledWith({
      where: { id: "e1", goal: { discipline: { userId: "user-a" } } },
    });
  });

  it("refuses to delete an exercise with training history", async () => {
    prisma.scheduledExercise.findFirst.mockResolvedValue({ id: "s1" });

    const response = await request("DELETE", "/exercises/e1");

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ code: "hasHistory" });
    expect(prisma.scheduledExercise.findFirst).toHaveBeenCalledWith({
      where: {
        exercise: { id: "e1", goal: { discipline: { userId: "user-a" } } },
        ...trainingHistory,
      },
      select: { id: true },
    });
    expect(prisma.scheduledExercise.deleteMany).not.toHaveBeenCalled();
    expect(prisma.exercise.deleteMany).not.toHaveBeenCalled();
  });

  it("refuses to delete a goal or discipline whose exercises were trained", async () => {
    prisma.scheduledExercise.findFirst.mockResolvedValue({ id: "s1" });

    const goal = await request("DELETE", "/goals/g1");
    const discipline = await request("DELETE", "/disciplines/d1");

    expect([goal.status, discipline.status]).toEqual([409, 409]);
    expect(prisma.scheduledExercise.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          exercise: { goal: { id: "g1", discipline: { userId: "user-a" } } },
        }),
      }),
    );
    expect(prisma.scheduledExercise.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          exercise: { goal: { discipline: { id: "d1", userId: "user-a" } } },
        }),
      }),
    );
    expect(prisma.goal.deleteMany).not.toHaveBeenCalled();
    expect(prisma.discipline.deleteMany).not.toHaveBeenCalled();
  });

  it("deletes an untrained exercise with its plans and expired undos", async () => {
    const expired = new Date(Date.now() - UNDO_WINDOW_MS - 1000);
    prisma.scheduledExercise.findMany.mockResolvedValue([
      {
        id: "s-expired",
        deletedAt: expired,
        undoState: { completedAt: expired.toISOString() },
        videos: [],
      },
    ]);
    prisma.exercise.deleteMany.mockResolvedValue({ count: 1 });

    const response = await request("DELETE", "/exercises/e1");

    expect(response.status).toBe(204);
    expect(prisma.scheduledExercise.deleteMany).toHaveBeenCalledWith({
      where: {
        exercise: { id: "e1", goal: { discipline: { userId: "user-a" } } },
        NOT: trainingHistory,
        OR: [{ undoToken: null }, { id: { in: ["s-expired"] } }],
      },
    });
    expect(prisma.exercise.deleteMany).toHaveBeenCalled();
    // The account lock holds off status writes, the video lock uploads.
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(2);
  });

  it("refuses to delete an exercise a dog mastered", async () => {
    prisma.dogExercise.findFirst.mockResolvedValue({ dogId: "dog-a" });

    const response = await request("DELETE", "/exercises/e1");

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ code: "hasHistory" });
    expect(prisma.dogExercise.findFirst).toHaveBeenCalledWith({
      where: {
        exercise: { id: "e1", goal: { discipline: { userId: "user-a" } } },
        status: "mastered",
      },
      select: { dogId: true },
    });
    expect(prisma.exercise.deleteMany).not.toHaveBeenCalled();
  });

  it("refuses to delete a goal whose exercise a dog mastered", async () => {
    prisma.dogExercise.findFirst.mockResolvedValue({ dogId: "dog-a" });

    const response = await request("DELETE", "/goals/g1");

    expect(response.status).toBe(409);
    expect(prisma.goal.deleteMany).not.toHaveBeenCalled();
  });

  it("refuses to delete an exercise whose deleted session's videos can still be undone", async () => {
    prisma.scheduledExercise.findMany.mockResolvedValue([
      {
        id: "s-deleted",
        deletedAt: new Date(),
        videos: [{ id: "v1" }],
        undoState: { completedAt: null, undoneAt: new Date().toISOString() },
      },
    ]);

    const response = await request("DELETE", "/exercises/e1");

    expect(response.status).toBe(409);
    expect(prisma.scheduledExercise.deleteMany).not.toHaveBeenCalled();
  });

  it("refuses to delete an exercise whose result can still be undone", async () => {
    prisma.scheduledExercise.findMany.mockResolvedValue([
      {
        id: "s-cleared",
        deletedAt: null,
        videos: [],
        undoState: {
          completedAt: "2026-12-01T08:00:00.000Z",
          undoneAt: new Date().toISOString(),
        },
      },
    ]);

    const response = await request("DELETE", "/exercises/e1");

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ code: "hasHistory" });
    expect(prisma.scheduledExercise.deleteMany).not.toHaveBeenCalled();
  });

  it("refuses to delete a goal a dog has completed", async () => {
    prisma.dogGoal.findFirst.mockResolvedValue({ dogId: "dog-a" });

    const response = await request("DELETE", "/goals/g1");

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ code: "hasHistory" });
    expect(prisma.dogGoal.findFirst).toHaveBeenCalledWith({
      where: {
        goal: { id: "g1", discipline: { userId: "user-a" } },
        completedAt: { not: null },
      },
      select: { dogId: true },
    });
    expect(prisma.goal.deleteMany).not.toHaveBeenCalled();
  });

  it("doesn't check goal completions when deleting an exercise", async () => {
    prisma.exercise.deleteMany.mockResolvedValue({ count: 1 });

    const response = await request("DELETE", "/exercises/e1");

    expect(response.status).toBe(204);
    expect(prisma.dogGoal.findFirst).not.toHaveBeenCalled();
  });

  it("answers hasHistory when a session trained meanwhile blocks the delete", async () => {
    prisma.scheduledExercise.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: "s1" });
    prisma.goal.deleteMany.mockRejectedValue({ code: "P2003" });

    const response = await request("DELETE", "/goals/g1");

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ code: "hasHistory" });
  });

  it("asks to retry when a plan created meanwhile blocks the delete", async () => {
    prisma.goal.deleteMany.mockRejectedValue({ code: "P2003" });

    const response = await request("DELETE", "/goals/g1");

    expect(response.status).toBe(409);
    expect(await response.json()).not.toHaveProperty("code");
  });

  it("asks to retry when the delete times out waiting for a lock", async () => {
    prisma.$transaction.mockRejectedValue({ code: "P2028" });

    const response = await request("DELETE", "/exercises/e1");

    expect(response.status).toBe(409);
    expect(await response.json()).not.toHaveProperty("code");
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      maxWait: 5_000,
      timeout: 15_000,
    });
  });

  it("adds an exercise to the end of an owned goal", async () => {
    prisma.goal.findFirst.mockResolvedValue({ id: "g1" });
    prisma.exercise.aggregate.mockResolvedValue({ _max: { position: 2 } });
    prisma.exercise.create.mockImplementation(({ data }) =>
      Promise.resolve({ id: "e1", ...data }),
    );

    const response = await request("POST", "/goals/g1/exercises", {
      name: "Přivolání od hračky",
      procedure: "5 opakování",
    });

    expect(response.status).toBe(201);
    expect(prisma.exercise.create).toHaveBeenCalledWith({
      select: libraryExerciseSelect,
      data: {
        name: "Přivolání od hračky",
        procedure: "5 opakování",
        goalId: "g1",
        position: 3,
      },
    });
    expect(prisma.exercise.aggregate).toHaveBeenCalledWith({
      where: { goalId: "g1" },
      _max: { position: true },
    });
  });

  const step = {
    id: "f383d1a2-c606-4a11-8af1-fb0e995b2341",
    text: "Reward the dog.",
  };

  it("saves ordered steps separately from the description and discards blank rows", async () => {
    prisma.goal.findFirst.mockResolvedValue({ id: "g1" });
    prisma.exercise.aggregate.mockResolvedValue({ _max: { position: null } });
    prisma.exercise.create.mockImplementation(({ data }) =>
      Promise.resolve({ id: "e1", ...data }),
    );
    const response = await request("POST", "/goals/g1/exercises", {
      name: "Recall",
      procedure: "Keep the original description.",
      steps: [
        { ...step, text: " Reward the dog. " },
        { id: "f383d1a2-c606-4a11-8af1-fb0e995b2342", text: "   " },
      ],
    });
    expect(response.status).toBe(201);
    expect(prisma.exercise.create).toHaveBeenCalledWith({
      select: libraryExerciseSelect,
      data: expect.objectContaining({
        procedure: "Keep the original description.",
        steps: [step],
      }),
    });
  });

  it.each([
    [
      "too many steps",
      Array.from({ length: 31 }, (_, index) => ({
        id: `f383d1a2-c606-4a11-8af1-${String(index).padStart(12, "0")}`,
        text: "Step",
      })),
    ],
    ["a long step", [{ ...step, text: "x".repeat(301) }]],
    ["duplicate IDs", [step, step]],
    ["an invalid ID", [{ ...step, id: "invalid" }]],
    ["null", null],
    ["a non-array", {}],
  ])("rejects %s without writing any exercise", async (_label, steps) => {
    const response = await request("POST", "/goals/g1/exercises", {
      name: "Recall",
      steps,
    });
    expect(response.status).toBe(400);
    expect(prisma.exercise.create).not.toHaveBeenCalled();
  });

  it("preserves step IDs and order on an owner-scoped edit, and accepts clearing them", async () => {
    prisma.exercise.updateManyAndReturn.mockImplementation(({ data }) =>
      Promise.resolve([{ id: "e1", ...data }]),
    );
    const steps = [
      { id: "f383d1a2-c606-4a11-8af1-fb0e995b2342", text: "First" },
      { ...step, text: "Edited" },
    ];
    const response = await request("PATCH", "/exercises/e1", {
      name: "Recall",
      steps,
    });
    expect(response.status).toBe(200);
    expect(prisma.exercise.updateManyAndReturn).toHaveBeenCalledWith({
      select: libraryExerciseSelect,
      where: { id: "e1", goal: { discipline: { userId: "user-a" } } },
      data: { name: "Recall", procedure: null, steps },
    });
    const cleared = await request("PATCH", "/exercises/e1", {
      name: "Recall",
      steps: [],
    });
    expect(cleared.status).toBe(200);
    expect((await cleared.json()).steps).toEqual([]);
  });

  it("puts the first exercise of a goal at position 0", async () => {
    prisma.goal.findFirst.mockResolvedValue({ id: "g1" });
    prisma.exercise.aggregate.mockResolvedValue({ _max: { position: null } });
    prisma.exercise.create.mockImplementation(({ data }) =>
      Promise.resolve({ id: "e1", ...data }),
    );

    await request("POST", "/goals/g1/exercises", { name: "Z 5 m" });

    expect(prisma.exercise.create).toHaveBeenCalledWith({
      select: libraryExerciseSelect,
      data: expect.objectContaining({ position: 0 }),
    });
  });

  it("orders a goal's exercises by the handler's order in the detail", async () => {
    prisma.discipline.findFirst.mockResolvedValue(null);

    await request("GET", "/disciplines/d1");

    expect(prisma.discipline.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        include: {
          goals: expect.objectContaining({
            include: expect.objectContaining({
              exercises: expect.objectContaining({
                orderBy: [{ position: "asc" }, { createdAt: "asc" }],
              }),
            }),
          }),
        },
      }),
    );
  });

  describe("reordering a goal's exercises", () => {
    const exercises = [{ id: "e1" }, { id: "e2" }, { id: "e3" }];

    it("saves each exercise's new position", async () => {
      prisma.goal.findFirst.mockResolvedValue({ exercises });
      prisma.exercise.updateMany.mockResolvedValue({ count: 1 });

      const response = await request("PUT", "/goals/g1/exercise-order", {
        exerciseIds: ["e3", "e1", "e2"],
      });

      expect(response.status).toBe(204);
      expect(prisma.goal.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "g1", discipline: { userId: "user-a" } },
        }),
      );
      expect(prisma.exercise.updateMany.mock.calls).toEqual([
        [{ where: { id: "e3", goalId: "g1" }, data: { position: 0 } }],
        [{ where: { id: "e1", goalId: "g1" }, data: { position: 1 } }],
        [{ where: { id: "e2", goalId: "g1" }, data: { position: 2 } }],
      ]);
    });

    it("returns 404 for a goal the user does not own", async () => {
      prisma.goal.findFirst.mockResolvedValue(null);

      const response = await request("PUT", "/goals/foreign/exercise-order", {
        exerciseIds: ["e1"],
      });

      expect(response.status).toBe(404);
      expect(prisma.exercise.updateMany).not.toHaveBeenCalled();
    });

    it.each([
      { case: "a missing exercise", exerciseIds: ["e2", "e1"] },
      { case: "another goal's exercise", exerciseIds: ["e3", "e1", "x9"] },
      { case: "an extra exercise", exerciseIds: ["e1", "e2", "e3", "e4"] },
    ])("rejects a list with $case as stale", async ({ exerciseIds }) => {
      prisma.goal.findFirst.mockResolvedValue({ exercises });

      const response = await request("PUT", "/goals/g1/exercise-order", {
        exerciseIds,
      });

      expect(response.status).toBe(409);
      expect(prisma.exercise.updateMany).not.toHaveBeenCalled();
    });

    it.each([
      { exerciseIds: ["e1", "e1"] },
      { exerciseIds: ["e1", ""] },
      { exerciseIds: ["x".repeat(101)] },
      { exerciseIds: Array.from({ length: 501 }, (_, index) => `e${index}`) },
      { exerciseIds: "e1" },
      {},
    ])("rejects invalid input %o", async (body) => {
      const response = await request("PUT", "/goals/g1/exercise-order", body);

      expect(response.status).toBe(400);
      expect(prisma.goal.findFirst).not.toHaveBeenCalled();
    });
  });
});

const access = vi.hoisted(() => ({
  isPlus: true,
  activeDogId: null as string | null,
  needsDogChoice: false,
}));
vi.mock("@/shared/subscription/subscription-access", async (original) => ({
  ...(await original<object>()),
  subscriptionAccess: async () => ({ ...access }),
}));
