import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { overviewSchema } from "../api/overviewQueryOptions";
import { WeeklyRecap } from "./WeeklyRecap";

const recap = (planned = [0, 0, 0, 0, 0, 0, 0]) =>
  overviewSchema.shape.weeklyRecap.parse({
    weekStart: "2026-11-23",
    weekEnd: "2026-11-29",
    completed: 7,
    minutes: 140,
    dogs: [
      { id: "a", name: "Mája" },
      { id: "b", name: "Bára" },
    ],
    biggestGain: {
      dog: { id: "a", name: "Mája" },
      exercise: { id: "e", name: "Recall" },
      delta: 20,
    },
    nextWeek: { weekStart: "2026-11-30", planned },
  })!;

const stats = overviewSchema.shape.stats.parse({
  weekStart: "2026-11-30",
  weekEnd: "2026-12-06",
  completedExercises: 0,
  plannedExercises: 0,
  streakWeeks: 2,
  trainingMinutes: 0,
  satisfaction: null,
  satisfactionHistory: [
    { weekStart: "2026-11-16", rating: 4.5 },
    { weekStart: "2026-11-23", rating: 4 },
  ],
  successHistory: [
    { weekStart: "2026-11-16", successRate: 0.7 },
    { weekStart: "2026-11-23", successRate: 0.78 },
  ],
});

describe("weekly recap", () => {
  it("sums up last week with its biggest gain", () => {
    render(<WeeklyRecap recap={recap()} stats={stats} />);
    expect(
      screen.getByRole("heading", { name: "Last week", level: 2 }),
    ).toBeInTheDocument();
    expect(screen.getByText("2 h 20 min")).toBeInTheDocument();
    expect(screen.getByText("Mája: Recall")).toBeInTheDocument();
    expect(screen.getByText("+20 pts")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Copy/ }),
    ).not.toBeInTheDocument();
  });
});

describe("last week's quality and days (US-019)", () => {
  it("shows success and satisfaction with their change, green only for a gain", () => {
    render(<WeeklyRecap recap={recap()} stats={stats} />);
    expect(screen.getByText("78 %")).toBeInTheDocument();
    expect(screen.getByText("+8 pts")).toBeInTheDocument();
    expect(screen.getByText("4.0 / 5")).toBeInTheDocument();
    expect(screen.getByText("-0.5")).toBeInTheDocument();
  });

  it("draws the week's days, Monday first", () => {
    render(
      <WeeklyRecap
        recap={{ ...recap(), perDay: [2, 0, 1, 0, 3, 1, 0] }}
        stats={stats}
      />,
    );
    expect(screen.getByText("4 active days of 7")).toBeInTheDocument();
    expect(screen.getByLabelText("Mon: 2 done")).toBeInTheDocument();
    expect(screen.getByLabelText("Tue: 0 done")).toBeInTheDocument();
  });
});
