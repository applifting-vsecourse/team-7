import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { overviewSchema } from "../api/overviewQueryOptions";
import { WeeklyStats } from "./WeeklyStats";

const stats = (overrides: object = {}) =>
  overviewSchema.shape.stats.parse({
    weekStart: "2026-10-26",
    weekEnd: "2026-11-01",
    completedExercises: 3,
    plannedExercises: 5,
    streakWeeks: 5,
    trainingMinutes: 0,
    satisfaction: null,
    satisfactionHistory: [],
    ...overrides,
  });

const dog = (id: string, completed: number, planned: number) => ({
  dog: { id, name: id },
  completed,
  planned,
});

describe("weekly stats", () => {
  it("shows the streak in weeks without the pause note while it is not paused", () => {
    render(<WeeklyStats data={stats()} />);
    expect(screen.getByText("5 weeks")).toBeInTheDocument();
    expect(screen.queryByText(/Last week was a break/)).not.toBeInTheDocument();
  });

  it("explains a paused streak", () => {
    render(<WeeklyStats data={stats({ streakPaused: true })} />);
    expect(
      screen.getByText(
        "Last week was a break. Train this week to keep your streak.",
      ),
    ).toBeInTheDocument();
  });

  it("splits the week per dog, but not for a single dog", () => {
    const { rerender } = render(
      <WeeklyStats data={stats({ dogProgress: [dog("Bára", 3, 5)] })} />,
    );
    expect(
      screen.queryByRole("list", { name: "Progress by dog" }),
    ).not.toBeInTheDocument();
    rerender(
      <WeeklyStats
        data={stats({ dogProgress: [dog("Ada", 0, 2), dog("Bára", 3, 3)] })}
      />,
    );
    const rows = within(
      screen.getByRole("list", { name: "Progress by dog" }),
    ).getAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toEqual(["Ada0/2", "Bára3/3"]);
  });
});
