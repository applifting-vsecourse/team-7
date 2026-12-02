import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { UnfinishedEvents } from "./UnfinishedEvents";

vi.mock("@/features/auth/hooks/useSession", () => ({
  useSession: () => ({ user: { id: "owner" } }),
}));

const event = (id: string, date: string) => ({
  id,
  date,
  dogName: "Buddy",
  exercise: id,
  time: "18:00",
  durationMinutes: 20,
  state: "unfinished" as const,
});
const events = [
  event("Old", "2026-11-10"),
  event("Monday", "2026-11-30"),
  event("Tuesday", "2026-12-01"),
];

function renderList(before?: string) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <UnfinishedEvents events={events} today="2026-12-02" before={before} />
    </QueryClientProvider>,
  );
}

describe("overdue trainings (US-019)", () => {
  it("lists the last week and folds older ones away", async () => {
    renderList();
    expect(
      screen.getByRole("heading", { name: "Unfinished exercises" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Tuesday")).toBeInTheDocument();
    expect(screen.queryByText("Old")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Show 1 older" }));
    expect(screen.getByText("Old")).toBeInTheDocument();
  });

  it("with a past day chosen, lists only what was missed before it", () => {
    renderList("2026-12-01");
    expect(
      screen.getByRole("heading", { name: /^Unfinished before/ }),
    ).toBeInTheDocument();
    expect(screen.getByText("Monday")).toBeInTheDocument();
    expect(screen.queryByText("Tuesday")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Move to today: Monday" }),
    ).toBeInTheDocument();
  });
});
