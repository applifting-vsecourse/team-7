import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ScheduledEvent } from "@/entities/event/api/eventsQueryOptions";
import { endpoint } from "@/test/endpoint";
import { createScheduledExercise } from "@/test/fixtures/events";
import { createPlusSubscription } from "@/test/fixtures/subscription";
import { createExerciseVideo } from "@/test/fixtures/videos";
import { server } from "@/test/msw";

import { TrainingHistoryDialog } from "./TrainingHistoryDialog";

vi.mock("@/features/auth/hooks/useSession", () => ({
  useSession: () => ({ user: { id: "user-a" } }),
}));

const done = createScheduledExercise({
  id: "session-a",
  startsAt: "2026-11-01T08:00:00Z",
  rating: 4,
  completedAt: "2026-11-01T08:30:00Z",
  hasVideo: true,
});
const videosPath = endpoint("dogs/dog-a/sessions/session-a/videos");

beforeEach(() => {
  server.use(
    http.get(endpoint("users/me/subscription"), () =>
      HttpResponse.json(createPlusSubscription()),
    ),
    http.get(videosPath, () => HttpResponse.json([createExerciseVideo("v1")])),
    http.get(`${videosPath}/v1/playback`, () =>
      HttpResponse.json({
        url: "https://storage.example/v.mp4",
        expiresIn: 3600,
      }),
    ),
  );
});

function open(event: ScheduledEvent) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const invalidate = vi.spyOn(client, "invalidateQueries");
  render(
    <QueryClientProvider client={client}>
      <TrainingHistoryDialog event={event} onClose={vi.fn()} />
    </QueryClientProvider>,
  );
  return invalidate;
}

afterEach(cleanup);

describe("training history videos (Figma V7)", () => {
  it("plays a completed training's video without upload or remove", async () => {
    open(done);
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Play video 1" }),
      ).toBeEnabled(),
    );
    expect(screen.queryByRole("button", { name: "Upload video" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Remove video/ })).toBeNull();
  });

  it.each([
    ["without a video", { hasVideo: false }],
    ["left unfinished", { completedAt: null, rating: null }],
  ])("shows no videos for a training %s", (_, change) => {
    open({ ...done, ...change });
    expect(screen.getByRole("dialog")).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Videos" })).toBeNull();
  });

  it("leaves out an empty section when the only video failed", async () => {
    server.use(
      http.get(videosPath, () =>
        HttpResponse.json([createExerciseVideo("v1", "failed")]),
      ),
    );
    const invalidate = open(done);
    // The tile behind still says "Video": refresh it after the list arrives.
    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({
        queryKey: ["events", "user-a"],
      }),
    );
    expect(screen.queryByRole("heading", { name: "Videos" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Play video/ })).toBeNull();
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["dogProfiles", "user-a"],
    });
  });
});
