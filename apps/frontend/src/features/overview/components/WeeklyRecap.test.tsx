import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api-client";

import { overviewSchema } from "../api/overviewQueryOptions";
import { WeeklyRecap } from "./WeeklyRecap";

vi.mock("@/lib/api-client", () => ({
  api: { post: vi.fn(() => ({ json: async () => ({ created: 5 }) })) },
}));
vi.mock("@/features/auth/hooks/useSession", () => ({
  useSession: () => ({ user: { id: "owner" } }),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    children,
    className,
  }: {
    to: string;
    children: ReactNode;
    className?: string;
  }) => (
    <a href={to} className={className}>
      {children}
    </a>
  ),
}));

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

function renderRecap(data = recap(), weekStart = "2026-11-30") {
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <WeeklyRecap recap={data} weekStart={weekStart} />
    </QueryClientProvider>,
  );
}

describe("weekly recap", () => {
  beforeEach(() => vi.mocked(api.post).mockClear());

  it("sums up last week with its biggest gain", () => {
    renderRecap();
    expect(
      screen.getByRole("heading", { name: "Last week at a glance" }),
    ).toBeInTheDocument();
    expect(screen.getByText("2 h 20 min")).toBeInTheDocument();
    expect(screen.getByText("Mája: Recall")).toBeInTheDocument();
    expect(screen.getByText("+20 pts")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "This week" }),
    ).toBeInTheDocument();
  });

  it("copies the recap week into the empty one", async () => {
    renderRecap();
    await userEvent.click(
      screen.getByRole("button", { name: "Copy last week" }),
    );
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("events/copy-week", {
        json: {
          weekStart: "2026-11-23",
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
      }),
    );
  });

  it("shows a ready plan instead of the copy action", () => {
    renderRecap(recap([2, 0, 2, 0, 1, 0, 0]), "2026-11-23");
    expect(
      screen.getByRole("heading", { name: "Your week at a glance" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("5 exercises planned over 3 days. Have a great week!"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Copy/ }),
    ).not.toBeInTheDocument();
  });
});
