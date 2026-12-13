import { describe, expect, it } from "vitest";
import { mockDeep } from "vitest-mock-extended";
import { PrismaService } from "@/core/prisma/prisma.service";
import { withEventFlags } from "./event-videos";

describe("event flags", () => {
  it("flags trainings with a watchable or processing video of the owner's dog", async () => {
    const prisma = mockDeep<PrismaService>();
    prisma.dogExercise.findMany.mockResolvedValue([]);
    prisma.video.findMany.mockResolvedValue([
      { sessionId: "1", dogId: "dog-a" },
      // A video no longer attached to the session's dog doesn't count.
      { sessionId: "2", dogId: null },
    ] as never);
    const events = [
      { id: "1", dogId: "dog-a", exerciseId: "e1" },
      { id: "2", dogId: "dog-a", exerciseId: "e1" },
    ];
    expect(await withEventFlags(prisma, "user-a", events)).toEqual([
      {
        ...events[0],
        paused: false,
        hasVideo: true,
        seriesId: null,
        series: null,
        seriesRemainingCount: 0,
        seriesLastAt: null,
      },
      {
        ...events[1],
        paused: false,
        hasVideo: false,
        seriesId: null,
        series: null,
        seriesRemainingCount: 0,
        seriesLastAt: null,
      },
    ]);
    expect(prisma.video.findMany).toHaveBeenCalledWith({
      where: {
        userId: "user-a",
        sessionId: { in: ["1", "2"] },
        status: { notIn: ["failed", "deleting"] },
      },
      select: { sessionId: true, dogId: true },
    });
  });

  it("skips the video query when there are no trainings", async () => {
    const prisma = mockDeep<PrismaService>();
    expect(await withEventFlags(prisma, "user-a", [])).toEqual([]);
    expect(prisma.video.findMany).not.toHaveBeenCalled();
  });
  it("reports the actual last occurrence including completed sessions, independently of the recurrence boundary", async () => {
    const prisma = mockDeep<PrismaService>();
    prisma.dogExercise.findMany.mockResolvedValue([]);
    prisma.video.findMany.mockResolvedValue([]);
    prisma.exerciseSeries.findMany.mockResolvedValue([
      {
        id: "series",
        until: "2099-06-30",
        days: [1],
        occurrences: [
          { startsAt: new Date("2099-06-01T08:00:00Z"), completedAt: null },
          { startsAt: new Date("2099-06-08T08:00:00Z"), completedAt: null },
          {
            startsAt: new Date("2099-06-15T08:00:00Z"),
            completedAt: new Date("2099-06-15T08:00:00Z"),
          },
        ],
      },
    ] as never);
    const [event] = await withEventFlags(prisma, "user-a", [
      {
        id: "anchor",
        dogId: "dog",
        exerciseId: "exercise",
        seriesId: "series",
        startsAt: new Date("2099-06-08T08:00:00Z"),
      },
    ]);
    expect(event).toEqual(
      expect.objectContaining({
        seriesLastAt: "2099-06-15T08:00:00.000Z",
        seriesRemainingCount: 1,
        series: expect.objectContaining({ until: "2099-06-30" }),
      }),
    );
    expect(prisma.exerciseSeries.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({
          occurrences: {
            where: { deletedAt: null, dog: { userId: "user-a" } },
            select: { startsAt: true, completedAt: true },
          },
        }),
      }),
    );
  });
});
