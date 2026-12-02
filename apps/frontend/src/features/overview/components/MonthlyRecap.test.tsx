import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MonthlyRecap } from "./MonthlyRecap";

const month = (key: string, perDay: number[], previousCompleted = 0) => ({
  month: `${key}-01`,
  perDay,
  completed: perDay.reduce((sum, count) => sum + count, 0),
  activeDays: perDay.filter(Boolean).length,
  previousCompleted,
  bestDay: perDay.some(Boolean)
    ? `${key}-${String(perDay.indexOf(Math.max(...perDay)) + 1).padStart(2, "0")}`
    : null,
  topExercise: perDay.some(Boolean)
    ? { id: "e", name: "Recall", count: 6 }
    : null,
  successRate: perDay.some(Boolean) ? 0.78 : null,
});
const MONTHS: Record<string, ReturnType<typeof month>> = {
  "2026-12": month("2026-12", [1, 0, ...Array<number>(29).fill(0)]),
  "2026-11": month(
    "2026-11",
    Array.from({ length: 30 }, (_, index) =>
      index === 10 ? 3 : index % 3 ? 0 : 1,
    ),
    9,
  ),
  "2026-10": month("2026-10", Array<number>(31).fill(0), 4),
};

vi.mock("@/lib/api-client", () => ({
  api: {
    get: vi.fn((_: string, options: { searchParams: { month: string } }) => ({
      json: async () => MONTHS[options.searchParams.month],
    })),
  },
}));
vi.mock("@/features/auth/hooks/useSession", () => ({
  useSession: () => ({ user: { id: "owner" } }),
}));

function renderMonth() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MonthlyRecap />
    </QueryClientProvider>,
  );
}

describe("month card (US-017)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-02T10:00:00"));
  });
  afterEach(() => vi.useRealTimers());

  it("opens on the current month, without comparing a month still running", async () => {
    renderMonth();
    expect(
      screen.getByRole("heading", { name: "December" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("img", {
        name: "Trainings in December: 1 over 1 day",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/on last month/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next month" })).toBeDisabled();
  });

  it("lays the days out in Monday-to-Sunday weeks", async () => {
    renderMonth();
    const calendar = await screen.findByRole("img", { name: /December/ });
    // 1 December 2026 is a Tuesday: one empty cell before it.
    expect(calendar.children[0]).toBeEmptyDOMElement();
    expect(calendar.children[1]).toHaveTextContent("1");
    expect(within(calendar).getAllByText(/^\d+$/)).toHaveLength(31);
  });

  it("pages back to earlier months with their change and highlights", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderMonth();
    await user.click(screen.getByRole("button", { name: "Previous month" }));
    expect(
      await screen.findByRole("heading", { name: "November" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("+4 on last month")).toBeInTheDocument();
    expect(
      screen.getByText("Best day 11/11 · Most often Recall · Success rate 78%"),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Previous month" }));
    expect(
      await screen.findByText("No training this month yet."),
    ).toBeInTheDocument();
    expect(screen.getByText("−4 on last month")).toBeInTheDocument();
  });
});
