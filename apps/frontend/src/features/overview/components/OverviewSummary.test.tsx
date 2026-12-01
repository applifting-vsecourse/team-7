import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { overviewSchema } from "../api/overviewQueryOptions";
import { OverviewSummary } from "./OverviewSummary";

const media = vi.hoisted(() => ({ wide: true }));
vi.mock("@heroui/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@heroui/react")>()),
  useMediaQuery: () => media.wide,
}));
vi.mock("@/features/auth/hooks/useSession", () => ({
  useSession: () => ({ user: { id: "owner" } }),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="/">{children}</a>,
}));

const stats = overviewSchema.shape.stats.parse({
  weekStart: "2026-11-30",
  weekEnd: "2026-12-06",
  completedExercises: 1,
  plannedExercises: 5,
  streakWeeks: 5,
  trainingMinutes: 20,
  satisfaction: null,
  satisfactionHistory: [],
});
const recap = (planned: number[]) =>
  overviewSchema.shape.weeklyRecap.parse({
    weekStart: "2026-11-23",
    weekEnd: "2026-11-29",
    completed: 7,
    minutes: 140,
    dogs: [{ id: "a", name: "Mája" }],
    biggestGain: null,
    nextWeek: { weekStart: "2026-11-30", planned },
  });

function renderSummary(data: ReturnType<typeof recap>) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <OverviewSummary stats={stats} recap={data} month={null} />
    </QueryClientProvider>,
  );
}

describe("overview summary (US-017)", () => {
  it("shows this week and last week side by side on wide screens", () => {
    media.wide = true;
    renderSummary(recap([0, 0, 0, 0, 0, 0, 0]));
    expect(
      screen.getByRole("heading", { name: "This week", level: 2 }),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Last week at a glance" }),
    ).toBeVisible();
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  });

  it("puts them in tabs below xl, opening the recap while next week is empty", async () => {
    media.wide = false;
    renderSummary(recap([0, 0, 0, 0, 0, 0, 0]));
    expect(screen.getByRole("tab", { name: "Last week" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(
      screen.getByRole("button", { name: "Copy last week" }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "This week" }));
    expect(screen.getByText("5 weeks")).toBeInTheDocument();
  });

  it("opens this week first once the plan is ready", () => {
    media.wide = false;
    renderSummary(recap([1, 0, 2, 0, 0, 0, 0]));
    expect(screen.getByRole("tab", { name: "This week" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });
});
