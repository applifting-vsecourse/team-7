import { parseDate } from "@internationalized/date";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";

import { endpoint } from "@/test/endpoint";
import { server } from "@/test/msw";

import {
  adminAnalyticsQueryOptions,
  type AnalyticsData,
  type AnalyticsEventsData,
} from "@/features/admin/api/adminAnalyticsQueryOptions";
import { defaultRange } from "@/features/admin/lib/analyticsPeriod";

import { AnalyticsContent } from "./AnalyticsContent";

const usage = endpoint("admin/reports/usage");
const usageLog = endpoint("admin/reports/usage-log");
const metrics: AnalyticsData = {
  from: "2026-11-02",
  to: "2026-11-15",
  revenue: {
    months: [{ month: "2026-11", amountCzk: 690 }],
    yearly: 1,
    monthly: 0,
    yearlyShare: 1,
    monthlyShare: 0,
    reasons: [{ reason: null, count: 1 }],
    shared: { opened: 17, clicked: 8, registered: 3 },
  },
  activeUsers: 2,
  weeks: [
    {
      weekStart: "2026-11-02",
      activeUsers: 2,
      retainedNextWeek: 1,
      retention: 0.5,
    },
    {
      weekStart: "2026-11-09",
      activeUsers: 1,
      retainedNextWeek: null,
      retention: null,
    },
  ],
  retention: 0.5,
  trials: 0,
  convertedTrials: 0,
  trialConversion: null,
  cancellations: 1,
  actingUsers: 4,
  features: [
    { feature: "results", users: 2, share: 0.5 },
    { feature: "clicker", users: 1, share: 0.25 },
    { feature: "video", users: 0, share: 0 },
  ],
  funnel: { registered: 2, addedDog: 2, scheduledExercise: 1, savedResult: 1 },
};
const events: AnalyticsEventsData = {
  total: 2,
  counts: { result_saved: 1, subscription_cancelled: 1 },
  events: [
    { type: "subscription_cancelled", occurredAt: "2026-11-10T10:00:00Z" },
    { type: "result_saved", occurredAt: "2026-11-03T10:00:00Z" },
  ],
};

function renderContent() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <AnalyticsContent />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  server.use(
    http.get(usage, () => HttpResponse.json(metrics)),
    http.get(usageLog, () => HttpResponse.json(events)),
  );
});

describe("product analytics page", () => {
  it("rejects an invalid retention ratio before caching the summary", async () => {
    server.use(
      http.get(usage, () => HttpResponse.json({ ...metrics, retention: 2 })),
    );
    const client = new QueryClient();
    const query = adminAnalyticsQueryOptions(defaultPeriod());
    await expect(client.fetchQuery(query)).rejects.toBeInstanceOf(ZodError);
    expect(client.getQueryData(query.queryKey)).toBeUndefined();
  });

  it("defaults to the last four weeks starting on a Monday", () => {
    // Friday 4 Dec 2026.
    expect(defaultRange(parseDate("2026-12-04"))).toEqual({
      start: parseDate("2026-11-09"),
      end: parseDate("2026-12-04"),
    });
  });

  it("shows the four metrics, weekly retention and events without personal data", async () => {
    const requestedPeriod = vi.fn();
    server.use(
      http.get(usage, ({ request }) => {
        requestedPeriod(Object.fromEntries(new URL(request.url).searchParams));
        return HttpResponse.json(metrics);
      }),
    );
    renderContent();

    const summary = await screen.findByRole("region", {
      name: "Period summary",
    });
    const metric = (name: string) =>
      within(summary).getByText(name).parentElement!;
    expect(metric("Active users")).toHaveTextContent("2");
    expect(metric("Weekly retention")).toHaveTextContent("50%");
    // No trials started: a ratio over zero is not 0 %.
    expect(metric("Plus trial conversion")).toHaveTextContent(
      "Cannot be calculated",
    );
    expect(metric("Subscription cancellations")).toHaveTextContent("1");

    const revenue = screen.getByRole("region", { name: "Monthly revenue" });
    expect(revenue).toHaveTextContent("November 2026");
    expect(revenue).toHaveTextContent("690");
    expect(revenue).toHaveTextContent("100%");
    expect(revenue).toHaveTextContent("No reason given");
    expect(revenue).toHaveTextContent("Page opens17");
    expect(revenue).toHaveTextContent("Registration clicks8");
    expect(revenue).toHaveTextContent("Registrations from clicks3");

    // Weekly charts; the table below carries the same data for screen readers.
    expect(
      screen.getByRole("figure", { name: "Active users by week" }),
    ).toBeVisible();
    expect(
      screen.getByRole("figure", { name: "Retention by week" }),
    ).toBeVisible();

    const weeks = screen.getByRole("grid", { name: "Weekly activity" });
    expect(within(weeks).getAllByRole("row")).toHaveLength(3);
    expect(within(weeks).getByText("Known after 11/22")).toBeVisible();

    // The log is collapsed: it only verifies tracking.
    await userEvent.click(
      await screen.findByRole("button", { name: "Show the latest 2" }),
    );
    const list = await screen.findByRole("grid", { name: "Event log" });
    expect(within(list).getByText("Subscription cancelled")).toBeVisible();
    expect(within(list).getByText("Result saved")).toBeVisible();

    // Which features users really use, out of everyone who acted.
    const features = screen.getByRole("region", { name: "Feature usage" });
    expect(features).toHaveTextContent("How many of the 4 users");
    expect(within(features).getByText("Clicker").nextSibling).toHaveTextContent(
      "1 (25%)",
    );
    // Where new users drop off.
    const funnel = screen.getByRole("region", { name: "New users" });
    expect(
      within(funnel).getByText("Logged a result").nextSibling,
    ).toHaveTextContent("1 (50%)");

    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    expect(requestedPeriod).toHaveBeenCalledWith({
      ...defaultPeriod(),
      timeZone,
    });
  });

  it("switches the weekly charts between bars and lines", async () => {
    const user = userEvent.setup();
    renderContent();
    const chart = await screen.findByRole("figure", {
      name: "Active users by week",
    });
    expect(chart.querySelector("polyline")).toBeNull();

    await user.click(screen.getByRole("radio", { name: "Line" }));
    expect(screen.getByRole("radio", { name: "Line" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    // Two active weeks draw one line in each chart's first series.
    expect(chart.querySelectorAll("polyline")).toHaveLength(1);
    // Weeks show their whole range, not just the Monday.
    expect(chart).toHaveTextContent("11/2 – 11/8");
  });

  it("says when the period has no data", async () => {
    server.use(
      http.get(usage, () =>
        HttpResponse.json({
          ...metrics,
          activeUsers: 0,
          weeks: metrics.weeks.map((week) => ({
            ...week,
            activeUsers: 0,
            retainedNextWeek: null,
            retention: null,
          })),
          retention: null,
        }),
      ),
      http.get(usageLog, () =>
        HttpResponse.json({ total: 0, counts: {}, events: [] }),
      ),
    );
    renderContent();

    await waitFor(() =>
      expect(screen.getByText("No events in this period yet.")).toBeVisible(),
    );
    expect(
      screen.getByText(
        "Weekly activity appears here once someone saves a training result in this period.",
      ),
    ).toBeVisible();
    expect(screen.queryByRole("grid")).not.toBeInTheDocument();
  });

  it("shows an error with a retry", async () => {
    server.use(http.get(usage, () => HttpResponse.error(), { once: true }));
    const user = userEvent.setup();
    renderContent();

    expect(
      await screen.findByText("The summary could not be loaded."),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("region", { name: "Period summary" }),
    ).toBeVisible();
  });
});

function defaultPeriod() {
  const { start, end } = defaultRange();
  return { from: start.toString(), to: end.toString() };
}
