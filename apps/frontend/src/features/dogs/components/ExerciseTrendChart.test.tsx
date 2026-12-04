import type { ComponentProps } from "react";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ExerciseTrendChart } from "./ExerciseTrendChart";

const point = (id: string, date: string, text: string) => ({
  id,
  date,
  value: 0.5,
  text,
  title: text,
});

const renderChart = (
  points: ComponentProps<typeof ExerciseTrendChart>["points"],
) =>
  render(
    <ExerciseTrendChart
      points={points}
      ticks={["1", "2", "3", "4", "5"]}
      tone="accent"
      label="Rating trend"
      valueHeader="Rating"
    />,
  );

describe("exercise trend chart", () => {
  // jsdom has no CSS or layout, so this guards the structure only: the
  // caption renders outside the table box, so sr-only must sit on a plain
  // block wrapper around the table, never on the table itself (#135).
  it("wraps the screen-reader table and its caption in a plain sr-only block", () => {
    renderChart([
      point("a", "2026-11-02T10:00:00", "2 stars"),
      point("b", "2026-11-09T10:00:00", "4 stars"),
    ]);

    const table = screen.getByRole("table", { name: "Rating trend" });
    expect(
      within(table).getByRole("row", { name: /4 stars/ }),
    ).toBeInTheDocument();
    expect(table).not.toHaveAttribute("class");
    const wrapper = table.parentElement!;
    expect(wrapper.tagName).toBe("DIV");
    expect(wrapper.className).toBe("sr-only");
    expect(wrapper).toContainElement(
      screen.getByText("Rating trend", { selector: "caption" }),
    );
  });

  it("includes the year in table dates so different years stay distinct", () => {
    renderChart([
      point("a", "2025-11-02T10:00:00", "2 stars"),
      point("b", "2026-11-02T10:00:00", "4 stars"),
    ]);

    const table = screen.getByRole("table", { name: "Rating trend" });
    expect(
      within(table).getByRole("row", { name: /11\/2\/2025/ }),
    ).toBeInTheDocument();
    expect(
      within(table).getByRole("row", { name: /11\/2\/2026/ }),
    ).toBeInTheDocument();
  });

  it("renders nothing without points", () => {
    const { container } = renderChart([]);
    expect(container).toBeEmptyDOMElement();
  });
});
