import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GoalExam } from "./GoalExam";

const assignment = (examDate: string | null, mastered = 2) => ({
  goalId: "g",
  status: "in_progress" as const,
  examDate,
  examName: "Obedience 1",
  exercises: ["a", "b", "c"].map((exerciseId, index) => ({
    exerciseId,
    status: index < mastered ? ("mastered" as const) : ("in_progress" as const),
  })),
});
const names = new Map([
  ["a", "Heel"],
  ["b", "Sit"],
  ["c", "Recall"],
]);

describe("exam countdown", () => {
  afterEach(() => vi.useRealTimers());
  const at = (day: string) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(`${day}T10:00:00`));
  };

  it("counts down and names what is left to polish close to the date", () => {
    at("2026-11-30");
    render(
      <GoalExam
        assignment={assignment("2026-12-10")}
        dogName="Mája"
        exerciseNames={names}
      />,
    );
    expect(screen.getByText("Obedience 1")).toBeInTheDocument();
    expect(screen.getByText("10 d")).toBeInTheDocument();
    expect(screen.getByText("2 of 3 exercises mastered")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Still to polish: Recall. Focus on it over the last days.",
      ),
    ).toBeInTheDocument();
  });

  it("wishes good luck on the day and hides once the date has passed", () => {
    at("2026-12-10");
    const { rerender } = render(
      <GoalExam
        assignment={assignment("2026-12-10", 3)}
        dogName="Mája"
        exerciseNames={names}
      />,
    );
    expect(screen.getByText("Today is the day")).toBeInTheDocument();
    rerender(
      <GoalExam
        assignment={assignment("2026-12-09", 3)}
        dogName="Mája"
        exerciseNames={names}
      />,
    );
    expect(screen.queryByText("Today is the day")).not.toBeInTheDocument();
  });

  it("shows nothing without a date", () => {
    render(
      <GoalExam
        assignment={assignment(null)}
        dogName="Mája"
        exerciseNames={names}
      />,
    );
    expect(screen.queryByText("Readiness")).not.toBeInTheDocument();
  });
});
