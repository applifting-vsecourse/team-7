import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { WelcomeBack } from "./WelcomeBack";

vi.mock("@/features/events/components/ScheduleExerciseDialog", () => ({
  ScheduleExerciseDialog: (props: {
    initialDogId: string;
    initialExerciseId: string;
  }) => (
    <p>
      Scheduling {props.initialDogId} {props.initialExerciseId}
    </p>
  ),
}));

const welcome = {
  dog: { id: "dog-a", name: "Mája" },
  exercise: { id: "recall", name: "Recall" },
  easier: false,
  lastResult: { successful: 8, total: 10 },
};

describe("welcome back", () => {
  it("picks up where the handler left off, without mentioning the pause", async () => {
    render(<WelcomeBack welcome={welcome} />);
    expect(
      screen.getByText("Welcome back! Mája can't wait."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Pick up where you left off: Recall, last time 8/10."),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Plan Recall for today" }),
    );
    expect(screen.getByText("Scheduling dog-a recall")).toBeInTheDocument();
  });

  it("offers something the dog is good at after a long pause", () => {
    render(<WelcomeBack welcome={{ ...welcome, easier: true }} />);
    expect(
      screen.getByText("To warm up, something Mája is good at: Recall."),
    ).toBeInTheDocument();
  });
});
