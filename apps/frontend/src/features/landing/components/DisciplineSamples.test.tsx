import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api-client";

import { DisciplineSamples } from "./DisciplineSamples";

vi.mock("@/lib/api-client", () => ({ api: { get: vi.fn() } }));

const discipline = (key: string, name: string, goals: string[][]) => ({
  key,
  shortName: key,
  name,
  description: "",
  goals: goals.map(([goal, ...exercises]) => ({
    name: goal,
    exercises: exercises.map((exercise) => ({ name: exercise })),
  })),
});

const catalog = {
  categories: [
    {
      key: "scent",
      name: "Scent work",
      description: "Noses at work.",
      disciplines: [
        discipline("nosework", "Nosework", [["Find the box", "One box"]]),
      ],
    },
    {
      key: "everyday",
      name: "Everyday",
      description: "Life with a dog.",
      disciplines: [
        discipline("puppy", "Puppy basics", [["Settle", "On the mat"]]),
        discipline("recall", "Reliable recall", [
          ["Recall at home", "From 5 m"],
        ]),
        discipline("obedience", "Basic obedience", [
          ["Loose lead", "Name focus", "Turns"],
          ["Sit and stay", "Sit"],
        ]),
      ],
    },
    {
      key: "running",
      name: "Running",
      description: "Run as a team.",
      disciplines: [
        discipline("canicross", "Canicross basics", [["Start", "Line out"]]),
      ],
    },
    {
      key: "obstacles",
      name: "Obstacle sports",
      description: "Navigate a course.",
      disciplines: [
        discipline("agility", "Agility basics", [["Jumping", "One jump"]]),
      ],
    },
  ],
};

const respond = (result: () => Promise<unknown>) =>
  vi.mocked(api.get).mockReturnValue({ json: result } as never);

const renderSamples = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <DisciplineSamples />
    </QueryClientProvider>,
  );

describe("DisciplineSamples", () => {
  beforeEach(() => vi.mocked(api.get).mockReset());

  it("uses the ordered categories from the public sample endpoint", async () => {
    respond(async () => catalog);
    renderSamples();
    expect(
      await screen.findByRole("heading", { name: "Nosework" }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      "Scent work",
      "Everyday",
      "Running",
      "Obstacle sports",
    ]);
    expect(api.get).toHaveBeenCalledWith(
      "catalog/samples",
      expect.objectContaining({ searchParams: { lng: "en" } }),
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole("tab", { name: "Everyday" }));
    expect(
      screen.getByRole("heading", { name: "Puppy basics" }),
    ).toBeInTheDocument();
    expect(screen.getByText("2 goals · 3 exercises")).toBeInTheDocument();
    await user.keyboard("{ArrowRight}");
    expect(
      screen.getByRole("heading", { name: "Canicross basics" }),
    ).toBeInTheDocument();
  });

  it("retries after a failed load", async () => {
    const user = userEvent.setup();
    respond(async () => {
      throw new Error("down");
    });
    renderSamples();

    expect(
      await screen.findByText("The discipline samples couldn't be loaded."),
    ).toBeInTheDocument();
    respond(async () => catalog);
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("heading", { name: "Nosework" }),
    ).toBeInTheDocument();
  });

  it("says so when the catalog is empty", async () => {
    respond(async () => ({ categories: [] }));
    renderSamples();

    expect(
      await screen.findByText("There are no discipline samples yet."),
    ).toBeInTheDocument();
  });
});
