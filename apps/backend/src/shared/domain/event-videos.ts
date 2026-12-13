import type { Prisma } from "@/generated/prisma/client";
import { withPaused } from "./exercise-status";

/** Videos the handler sees: failed uploads and ones being deleted are hidden. */
export const visibleVideo = {
  status: { notIn: ["failed", "deleting"] },
} satisfies Prisma.VideoWhereInput;

/**
 * Sessions with a video to watch (Figma Event `Show video`), scoped like the
 * session's video list. Failed uploads and videos being deleted don't count;
 * ones still processing do, since they become playable on their own.
 */
async function sessionsWithVideo(
  prisma: Prisma.TransactionClient,
  userId: string,
  events: { id: string; dogId: string }[],
) {
  if (!events.length) return new Set<string>();
  const videos = await prisma.video.findMany({
    where: {
      userId,
      sessionId: { in: events.map(({ id }) => id) },
      ...visibleVideo,
    },
    select: { sessionId: true, dogId: true },
  });
  return new Set(videos.map(({ sessionId, dogId }) => `${sessionId}:${dogId}`));
}

/** What a calendar tile shows besides the training itself: paused, video. */
export async function withEventFlags<
  T extends {
    id: string;
    dogId: string;
    exerciseId: string | null;
    seriesId?: string | null;
    startsAt?: Date;
  },
>(prisma: Prisma.TransactionClient, userId: string, events: T[]) {
  const [paused, videos] = await Promise.all([
    withPaused(prisma, events),
    sessionsWithVideo(prisma, userId, events),
  ]);
  const seriesIds = [
    ...new Set(
      events.flatMap((event) => (event.seriesId ? [event.seriesId] : [])),
    ),
  ];
  const series = seriesIds.length
    ? await prisma.exerciseSeries.findMany({
        where: { id: { in: seriesIds } },
        select: {
          id: true,
          dogId: true,
          days: true,
          endType: true,
          weeks: true,
          until: true,
          timeZone: true,
          time: true,
          durationMinutes: true,
          startsAt: true,
          occurrences: {
            where: { deletedAt: null, dog: { userId } },
            select: { startsAt: true, completedAt: true },
          },
        },
      })
    : [];
  return paused.map((event) => {
    const rule = series.find((item) => item.id === event.seriesId);
    const occurrences = rule?.occurrences ?? [];
    return {
      ...event,
      seriesId: event.seriesId ?? null,
      series: rule
        ? {
            id: rule.id,
            dogId: rule.dogId,
            days: rule.days,
            endType:
              rule.endType === "date" ? ("date" as const) : ("weeks" as const),
            weeks: rule.weeks,
            until: rule.until,
            timeZone: rule.timeZone,
            time: rule.time,
            durationMinutes: rule.durationMinutes,
            startsAt: rule.startsAt,
          }
        : null,
      seriesRemainingCount: occurrences.filter(
        (item) =>
          !item.completedAt &&
          (!event.startsAt || item.startsAt >= event.startsAt),
      ).length,
      seriesLastAt: occurrences.length
        ? new Date(
            Math.max(...occurrences.map((item) => item.startsAt.getTime())),
          ).toISOString()
        : null,
      hasVideo: videos.has(`${event.id}:${event.dogId}`),
    };
  });
}
