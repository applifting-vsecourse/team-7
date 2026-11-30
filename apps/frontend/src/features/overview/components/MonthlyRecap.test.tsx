import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { overviewSchema } from "../api/overviewQueryOptions";
import { MonthlyRecap } from "./MonthlyRecap";

const recap = (overrides: object = {}) =>
  overviewSchema.shape.monthlyRecap.parse({
    month: "2026-11-01",
    perDay: Array.from({ length: 30 }, (_, index) =>
      index === 10 ? 3 : index % 3 ? 0 : 1,
    ),
    completed: 13,
    activeDays: 11,
    previousCompleted: 9,
    bestDay: "2026-11-11",
    topExercise: { id: "e", name: "Recall", count: 6 },
    successRate: 0.78,
    ...overrides,
  })!;

describe("monthly recap", () => {
  it("sums up the month with a calendar and the gain on the month before", () => {
    render(<MonthlyRecap recap={recap()} />);
    expect(
      screen.getByRole("heading", { name: "November at a glance" }),
    ).toBeInTheDocument();
    expect(screen.getByText("+4 on last month")).toBeInTheDocument();
    expect(
      screen.getByRole("img", {
        name: "Trainings in November: 13 over 11 days",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Recall")).toBeInTheDocument();
    expect(screen.getByText("78%")).toBeInTheDocument();
  });

  it("shows fewer trainings neutrally", () => {
    render(<MonthlyRecap recap={recap({ previousCompleted: 20 })} />);
    expect(screen.getByText("−7 on last month")).toBeInTheDocument();
  });
});
