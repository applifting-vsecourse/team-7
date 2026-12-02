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

describe("weekly recap", () => {
  it("sums up last week with its biggest gain", () => {
    render(<WeeklyRecap recap={recap()} />);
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
