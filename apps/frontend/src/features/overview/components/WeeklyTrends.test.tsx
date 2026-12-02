import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { overviewSchema } from "../api/overviewQueryOptions";
import { WeeklyTrends } from "./WeeklyTrends";

const stats = overviewSchema.shape.stats.parse({
  weekStart: "2026-10-26",
  weekEnd: "2026-11-01",
  completedExercises: 3,
  plannedExercises: 4,
  streakWeeks: 0,
  trainingMinutes: 0,
  satisfaction: null,
  satisfactionHistory: [],
});

const row = (name: string) =>
  screen.getByRole("row", { name: new RegExp(name) });

describe("weekly trends table", () => {
  it("has six week columns with relative labels and the Monday-Sunday range", () => {
    render(<WeeklyTrends data={stats} />);
    const headers = screen.getAllByRole("columnheader");
    expect(headers).toHaveLength(8); // blank corner, 6 weeks, change
    expect(headers[1]).toHaveTextContent("5 weeks ago");
    expect(headers[5]).toHaveTextContent("Last week10/19 – 10/25");
    expect(headers[6]).toHaveTextContent("This week10/26 – 11/1");
  });

  it("keeps columns aligned: a week without a rating shows a marker while other rows show values", () => {
    render(
      <WeeklyTrends
        data={{
          ...stats,
          successRate: 0.8,
          successHistory: [{ weekStart: "2026-10-19", successRate: 0.7 }],
          planHistory: [{ weekStart: "2026-10-19", rate: 0.5 }],
        }}
      />,
    );
    expect(within(row("Satisfaction")).getAllByText("–")).toHaveLength(6);
    expect(within(row("Success rate")).getByText("70%")).toBeInTheDocument();
    const plan = within(row("Plan completion"));
    expect(plan.getByText("50%")).toBeInTheDocument();
    expect(plan.getByText("75%")).toBeInTheDocument();
  });

  it("shows a change chip only when this and last week are both measured", () => {
    const { rerender } = render(
      <WeeklyTrends
        data={{
          ...stats,
          successRate: 0.8,
          successHistory: [{ weekStart: "2026-10-12", successRate: 0.7 }],
        }}
      />,
    );
    expect(screen.queryByText("+10%")).not.toBeInTheDocument();
    rerender(
      <WeeklyTrends
        data={{
          ...stats,
          successRate: 0.8,
          successHistory: [{ weekStart: "2026-10-19", successRate: 0.7 }],
        }}
      />,
    );
    expect(within(row("Success rate")).getByText("+10%")).toBeInTheDocument();
  });
});
