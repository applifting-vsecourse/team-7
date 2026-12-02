import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api-client";

import { overviewSchema } from "../api/overviewQueryOptions";
import { CopyWeekPlan } from "./CopyWeekPlan";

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

function renderPlan(data = recap(), onCopied = vi.fn()) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CopyWeekPlan recap={data} onCopied={onCopied} />
    </QueryClientProvider>,
  );
  return onCopied;
}

describe("copying last week's plan (US-011, US-019)", () => {
  beforeEach(() => vi.mocked(api.post).mockClear());

  it("copies last week into this empty one", async () => {
    const onCopied = renderPlan();
    expect(
      screen.getByRole("heading", { name: "This week", level: 2 }),
    ).toBeInTheDocument();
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
    await waitFor(() => expect(onCopied).toHaveBeenCalled());
  });

  it("shows the ready plan once copied", () => {
    renderPlan(recap([2, 0, 2, 0, 1, 0, 0]));
    expect(
      screen.getByText("5 exercises planned over 3 days."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Copy/ }),
    ).not.toBeInTheDocument();
  });
});
