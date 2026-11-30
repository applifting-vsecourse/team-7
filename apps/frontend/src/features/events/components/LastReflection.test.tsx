import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { dogExerciseQueryOptions } from "@/features/dogs/api/dogExerciseQueryOptions";

import { LastReflection } from "./LastReflection";

vi.mock("@/features/auth/hooks/useSession", () => ({
  useSession: () => ({ user: { id: "owner" } }),
}));

const training = (
  id: string,
  completedAt: string | null,
  helped: string[] = [],
  note: string | null = null,
) => ({
  id,
  kind: "exercise" as const,
  dogId: "dog-a",
  startsAt: completedAt ?? "2026-11-30T08:00:00Z",
  durationMinutes: 10,
  rating: completedAt ? 4 : null,
  note,
  helped,
  completedAt,
  paused: false,
  hasVideo: false,
  dog: { id: "dog-a", name: "Mája", avatarVersion: null },
  exercise: {
    id: "recall",
    name: "Recall",
    procedure: null,
    goal: {
      id: "g",
      name: "Goal",
      discipline: { id: "d", name: "Obedience" },
    },
  },
});

function renderRecall(events: ReturnType<typeof training>[]) {
  const client = new QueryClient();
  client.setQueryData(
    dogExerciseQueryOptions("owner", "dog-a", "recall").queryKey,
    {
      dog: { id: "dog-a", name: "Mája", avatarVersion: null, archivedAt: null },
      exercise: {
        id: "recall",
        name: "Recall",
        procedure: null,
        goal: {
          id: "g",
          name: "Goal",
          discipline: { id: "d", name: "Obedience" },
        },
        assigned: true,
        status: "in_progress",
        goalStatus: "in_progress",
      },
      events,
    },
  );
  render(
    <QueryClientProvider client={client}>
      <LastReflection
        dogId="dog-a"
        exerciseId="recall"
        before="2026-11-30T08:00:00Z"
      />
    </QueryClientProvider>,
  );
}

describe("last reflection", () => {
  it("recalls what helped in the latest earlier training", () => {
    renderRecall([
      training("old", "2026-11-10T08:00:00Z", ["treat"]),
      training("last", "2026-11-20T08:00:00Z", ["toy", "calm"], "Toy late"),
      training("plain", "2026-11-25T08:00:00Z"),
      training("later", "2026-12-02T08:00:00Z", ["busy"]),
    ]);
    expect(
      screen.getByText("Last time this helped: toy, calm place"),
    ).toBeInTheDocument();
    expect(screen.getByText("“Toy late”")).toBeInTheDocument();
  });

  it("stays hidden without an earlier reflection", () => {
    renderRecall([training("plain", "2026-11-25T08:00:00Z")]);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByText(/Last time/)).not.toBeInTheDocument();
  });
});
