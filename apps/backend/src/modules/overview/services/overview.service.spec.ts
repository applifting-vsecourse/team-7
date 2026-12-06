import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { mockDeep } from "vitest-mock-extended";
import { PrismaService } from "@/core/prisma/prisma.service";
import { NeglectedDisciplinesService } from "./neglected-disciplines.service";
import { OverviewService } from "./overview.service";

const access = vi.hoisted(() => ({
  isPlus: true,
  activeDogId: null as string | null,
  needsDogChoice: false,
}));

const record = (
  startsAt: string,
  completedAt: string | null,
  rating: number | null = null,
) => ({
  dogId: "dog-a",
  dog: { id: "dog-a", name: "Bára" },
  startsAt: new Date(startsAt),
  completedAt: completedAt ? new Date(completedAt) : null,
  rating,
  durationMinutes: 20,
  exercise: { goal: { disciplineId: "agility" } },
});

// Statistics, local days and the neglected warning are covered in `../domain`.
describe("overview", () => {
  const prisma = mockDeep<PrismaService>();
  const neglected = mockDeep<NeglectedDisciplinesService>();
  const service = new OverviewService(prisma, neglected);
  beforeEach(() => {
    vi.resetAllMocks();
    Object.assign(access, { isPlus: true, activeDogId: null });
    // One read snapshot: every query runs in the same transaction.
    prisma.$transaction.mockImplementation(
      (run) => (run as (tx: typeof prisma) => unknown)(prisma) as never,
    );
    prisma.scheduledExercise.findMany.mockResolvedValue([]);
    prisma.dogExercise.findMany.mockResolvedValue([]);
    prisma.video.findMany.mockResolvedValue([]);
    neglected.findPlannable.mockResolvedValue([]);
    neglected.rank.mockResolvedValue([]);
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-25T23:30:00Z")); // Monday in Prague, DST has ended.
  });
  afterEach(() => vi.useRealTimers());

  describe("month card (US-017)", () => {
    it("reads the month and the one before for the selected dogs", async () => {
      prisma.scheduledExercise.findMany.mockResolvedValue([
        {
          ...record("2026-10-20T08:00:00Z", "2026-10-20T08:00:00Z"),
          exercise: null,
        },
        {
          ...record("2026-09-20T08:00:00Z", "2026-09-20T08:00:00Z"),
          exercise: null,
        },
      ] as never);
      const result = await service.month("owner", {
        timeZone: "Europe/Prague",
        dogIds: ["dog-a"],
        month: "2026-10",
      });
      expect(result).toMatchObject({ month: "2026-10-01", completed: 1 });
      expect(result.previousCompleted).toBe(1);
      const where = prisma.scheduledExercise.findMany.mock.calls[0]![0]?.where;
      expect(where?.dogId).toEqual({ in: ["dog-a"] });
      expect(where?.completedAt).toMatchObject({
        gte: new Date("2026-08-31T00:00:00Z"),
        lt: new Date("2026-11-02T00:00:00Z"),
      });
    });

    it("rejects a month after the current one", async () => {
      await expect(
        service.month("owner", { timeZone: "Europe/Prague", month: "2026-11" }),
      ).rejects.toThrow("this month or an earlier one");
    });
  });

  it("reads everything from one snapshot", async () => {
    await service.get("owner", { timeZone: "Europe/Prague" });
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: "RepeatableRead",
    });
  });

  it("groups local days, includes old overdue events, and excludes completed history from the lists", async () => {
    const old = { id: "old", ...record("2026-01-01T09:00:00Z", null) };
    const completedToday = {
      id: "done",
      ...record("2026-10-25T22:30:00Z", "2026-10-25T23:15:00Z", 5),
    };
    const tomorrow = {
      id: "tomorrow",
      ...record("2026-10-26T23:00:00Z", null),
    };
    const later = { id: "later", ...record("2026-10-27T23:00:00Z", null) };
    const yesterday = {
      id: "yesterday",
      ...record("2026-10-25T08:00:00Z", "2026-10-25T08:00:00Z", 3),
    };
    const records = [old, completedToday, tomorrow, later, yesterday];
    prisma.scheduledExercise.findMany
      .mockResolvedValueOnce(records as never)
      .mockResolvedValueOnce(records as never);
    const result = await service.get("owner", {
      timeZone: "Europe/Prague",
      dogIds: ["dog-a"],
    });
    expect(result.today).toBe("2026-10-26");
    expect(result.tomorrow).toBe("2026-10-27");
    expect(result.events.map((event) => event.id)).toEqual([
      "old",
      "done",
      "tomorrow",
    ]);
    expect(result.stats).toMatchObject({
      weekStart: "2026-10-26",
      completedExercises: 1,
      plannedExercises: 3,
    });
    // Stats and lists follow the filter; the streak query (third) does not.
    for (const [query] of prisma.scheduledExercise.findMany.mock.calls.slice(
      0,
      2,
    )) {
      expect(query?.where).toMatchObject({
        dog: { userId: "owner", archivedAt: null },
        deletedAt: null,
        dogId: { in: ["dog-a"] },
      });
    }
    // Overdue events have no lower date bound.
    expect(
      prisma.scheduledExercise.findMany.mock.calls[1]![0]?.where?.OR,
    ).toEqual(
      expect.arrayContaining([
        { completedAt: null, startsAt: { lt: expect.any(Date) } },
      ]),
    );
  });

  it("covers the last hour of tomorrow across the autumn DST transition", async () => {
    vi.setSystemTime(new Date("2026-10-24T22:00:00Z"));
    const event = {
      id: "late-tomorrow",
      ...record("2026-10-26T22:30:00Z", null),
    };
    prisma.scheduledExercise.findMany
      .mockResolvedValueOnce([event] as never)
      .mockResolvedValueOnce([event] as never);
    const result = await service.get("owner", { timeZone: "Europe/Prague" });
    expect(result.tomorrow).toBe("2026-10-26");
    expect(result.events.map((item) => item.id)).toEqual(["late-tomorrow"]);
    const range = prisma.scheduledExercise.findMany.mock.calls[1]![0]?.where
      ?.OR as { startsAt?: { lt: Date } }[];
    expect(range[0]!.startsAt!.lt.getTime()).toBeGreaterThan(
      event.startsAt.getTime(),
    );
  });

  it("filters to no dogs when none are selected", async () => {
    const result = await service.get("owner", { timeZone: "UTC", dogIds: [] });
    expect(
      prisma.scheduledExercise.findMany.mock.calls[0]![0]?.where?.dogId,
    ).toEqual({ in: [] });
    expect(result.events).toEqual([]);
    expect(neglected.findPlannable).toHaveBeenCalledWith("owner", [], prisma);
  });

  it("loads 42 local days of completions and open trainings up to this week's end, padded for time zones", async () => {
    await service.get("owner", { timeZone: "Europe/Prague" });
    const range = prisma.scheduledExercise.findMany.mock.calls[0]![0]?.where
      ?.OR as {
      completedAt: { gte: Date; lte: Date } | null;
      startsAt?: { gte: Date; lt: Date };
    }[];
    expect(range[0]!.completedAt!.gte).toEqual(
      new Date("2026-09-14T00:00:00Z"),
    );
    expect(range[0]!.completedAt!.lte).toEqual(new Date());
    expect(range[1]!.startsAt).toEqual({
      gte: new Date("2026-09-14T00:00:00Z"),
      lt: new Date("2026-11-03T00:00:00Z"),
    });
  });

  it("counts the weekly streak from all completions of every dog, ignoring the filter", async () => {
    vi.setSystemTime(new Date("2026-10-28T12:00:00Z"));
    prisma.scheduledExercise.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          ...record("2026-08-10T09:00:00Z", "2026-08-10T09:00:00Z"),
          exercise: null,
        },
        {
          ...record("2026-10-20T09:00:00Z", "2026-10-20T09:00:00Z"),
          exercise: null,
        },
      ] as never);
    const result = await service.get("owner", {
      timeZone: "UTC",
      dogIds: ["dog-a"],
    });
    expect(result.stats).toMatchObject({ streakWeeks: 1, streakPaused: false });
    const where = prisma.scheduledExercise.findMany.mock.calls[2]![0]?.where;
    expect(where).toEqual({
      dog: { userId: "owner", archivedAt: null },
      deletedAt: null,
      completedAt: { not: null, lte: new Date() },
    });
  });

  it("reads last week's recap only for the selected dogs", async () => {
    await service.get("owner", { timeZone: "UTC", dogIds: ["dog-a"] });
    const calls = prisma.scheduledExercise.findMany.mock.calls;
    expect(calls[3]![0]?.where?.dogId).toEqual({ in: ["dog-a"] });
    expect(calls[4]![0]?.where?.dogId).toEqual({ in: ["dog-a"] });
  });

  it("counts the Free streak only from the active dog", async () => {
    Object.assign(access, { isPlus: false, activeDogId: "dog-a" });
    await service.get("owner", { timeZone: "UTC", dogIds: ["dog-b"] });
    expect(
      prisma.scheduledExercise.findMany.mock.calls[2]![0]?.where?.dogId,
    ).toEqual({ in: ["dog-a"] });
  });

  it("ranks plannable disciplines against the week's records", async () => {
    const records = [record("2026-10-27T08:00:00Z", null)];
    const plannable = [
      {
        dog: { id: "dog-a", name: "Bára", avatarVersion: null },
        discipline: { id: "agility", name: "Agility" },
      },
    ];
    const ranked = [{ ...plannable[0]!, lastTrainedAt: null }];
    prisma.scheduledExercise.findMany.mockResolvedValueOnce(records as never);
    neglected.findPlannable.mockResolvedValue(plannable);
    neglected.rank.mockResolvedValue(ranked);
    const result = await service.get("owner", {
      timeZone: "Europe/Prague",
      dogIds: ["dog-a"],
    });
    expect(neglected.findPlannable).toHaveBeenCalledWith(
      "owner",
      ["dog-a"],
      prisma,
    );
    expect(neglected.rank).toHaveBeenCalledWith(
      plannable,
      records,
      expect.objectContaining({
        weekStart: "2026-10-26",
        weekEnd: "2026-11-01",
      }),
      prisma,
    );
    expect(result.neglected).toBe(ranked);
  });

  it("lists an overdue lesson with a trainer as not paused", async () => {
    vi.setSystemTime(new Date("2026-10-28T12:00:00Z"));
    const lesson = {
      id: "lesson",
      ...record("2026-10-26T17:00:00Z", null),
      kind: "lesson",
      exerciseId: null,
      exercise: null,
    };
    prisma.scheduledExercise.findMany
      .mockResolvedValueOnce([lesson] as never)
      .mockResolvedValueOnce([lesson] as never);
    const overview = await service.get("owner", { timeZone: "UTC" });
    expect(overview.events).toEqual([
      expect.objectContaining({ id: "lesson", paused: false }),
    ]);
    // Lessons have no exercise to look up as paused.
    expect(prisma.dogExercise.findMany).not.toHaveBeenCalled();
  });

  it("marks a training of the owner's dog that has a video", async () => {
    vi.setSystemTime(new Date("2026-10-28T12:00:00Z"));
    const training = {
      id: "training",
      ...record("2026-10-28T08:00:00Z", "2026-10-28T08:30:00Z", 4),
      kind: "exercise",
      exerciseId: "e1",
    };
    prisma.scheduledExercise.findMany
      .mockResolvedValueOnce([training] as never)
      .mockResolvedValueOnce([training] as never);
    prisma.video.findMany.mockResolvedValue([
      { sessionId: "training", dogId: "dog-a" },
    ] as never);
    const overview = await service.get("owner", { timeZone: "UTC" });
    expect(overview.events).toEqual([
      expect.objectContaining({ id: "training", hasVideo: true }),
    ]);
    expect(prisma.video.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ userId: "owner" }),
      }),
    );
  });
});

// Existing feature scenarios run with Plus; Free boundaries are covered in subscription-access.spec.ts.
vi.mock("@/shared/subscription/subscription-access", async (original) => ({
  ...(await original<object>()),
  subscriptionAccess: async () => access,
  assertDogAccess: async () => {},
  assertPlus: async () => {},
  lockSubscription: async () => {},
}));
