import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { dogYearRecapQueryOptions } from "../api/dogYearRecapQueryOptions";
import { YearRecapTeaser } from "./YearRecapTeaser";

vi.mock("@/features/auth/hooks/useSession", () => ({
  useSession: () => ({ user: { id: "owner" } }),
}));

const recap = {
  year: 2026,
  trainings: 152,
  minutes: 2940,
  perMonth: [6, 9, 11, 8, 12, 10, 7, 9, 14, 22, 18, 26],
  topExercises: [
    { id: "a", name: "Recall", count: 41 },
    { id: "b", name: "Heel", count: 33 },
  ],
  biggestLeap: { exercise: { id: "a", name: "Recall" }, from: 30, to: 85 },
  longestStreakWeeks: 11,
  handlerType: { kind: "early" as const, share: 68 },
  goals: [
    { id: "g", name: "Reliable recall", completedAt: "2026-11-06T10:00:00Z" },
  ],
};

function renderTeaser(data: typeof recap | null) {
  const client = new QueryClient();
  client.setQueryData(
    dogYearRecapQueryOptions("owner", "dog-a").queryKey,
    data,
  );
  render(
    <QueryClientProvider client={client}>
      <YearRecapTeaser dogId="dog-a" dogName="Mája" />
    </QueryClientProvider>,
  );
}

describe("year recap", () => {
  it("stays hidden without a recap", () => {
    renderTeaser(null);
    expect(
      screen.queryByRole("button", { name: /Play/ }),
    ).not.toBeInTheDocument();
  });

  it("plays the year as a story slide by slide", async () => {
    const user = userEvent.setup();
    renderTeaser(recap);
    expect(
      screen.getByRole("heading", { name: "Mája: your 2026" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Play the recap" }));
    expect(
      screen.getByText("Mája, this was your year on the field."),
    ).toBeInTheDocument();
    const next = () => user.click(screen.getByRole("button", { name: "Next" }));
    await next();
    expect(screen.getByText("152")).toBeInTheDocument();
    await next();
    expect(screen.getByText("December")).toBeInTheDocument();
    await next();
    expect(screen.getByText("41×")).toBeInTheDocument();
    await next();
    expect(screen.getByText("+55 pts")).toBeInTheDocument();
    await next();
    expect(screen.getByText("Early bird")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Previous" }));
    expect(screen.getByText("+55 pts")).toBeInTheDocument();
    await user.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}");
    expect(
      screen.getByText("Thanks for a great year, Mája!"),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Share" })).toBeInTheDocument();
  });
});
