import type { z } from "zod";

import type { videoSchema } from "@/features/events/videos/api/videosQueryOptions";

type VideoInput = z.input<typeof videoSchema>;

export function createExerciseVideo(
  id: string,
  status: VideoInput["status"] = "completed",
): VideoInput {
  return {
    id,
    status,
    duration: status === "completed" ? 42 : null,
    error: null,
    createdAt: "2026-11-06T10:00:00Z",
    updatedAt: "2026-11-06T10:00:00Z",
  };
}
