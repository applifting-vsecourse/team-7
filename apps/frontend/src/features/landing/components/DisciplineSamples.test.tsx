import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";

import {
  catalogSamplesQueryOptions,
  type CatalogCategory,
  type CatalogDiscipline,
} from "@/entities/catalog/api/catalogQueryOptions";
import { endpoint } from "@/test/endpoint";
import { server } from "@/test/msw";

import { DisciplineSamples } from "./DisciplineSamples";

const samples = endpoint("catalog/samples");

const discipline = (
  key: string,
  name: string,
  goals: [string, ...string[]][],
): CatalogDiscipline => ({
  key,
  shortName: key,
  name,
  description: "",
  goals: goals.map(([goal, ...exercises]) => ({
    name: goal,
    exercises: exercises.map((exercise) => ({ name: exercise })),
  })),
});

const catalog: { categories: CatalogCategory[] } = {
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
  it("rejects malformed catalog categories before caching them", async () => {
    server.use(
      http.get(samples, () => HttpResponse.json({ categories: null })),
    );
    const client = new QueryClient();
    const query = catalogSamplesQueryOptions("en");
    await expect(client.fetchQuery(query)).rejects.toBeInstanceOf(ZodError);
    expect(client.getQueryData(query.queryKey)).toBeUndefined();
  });

  it("uses the ordered categories from the public sample endpoint", async () => {
    const requestedLanguage = vi.fn();
    server.use(
      http.get(samples, ({ request }) => {
        requestedLanguage(new URL(request.url).searchParams.get("lng"));
        return HttpResponse.json(catalog);
      }),
    );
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
    expect(requestedLanguage).toHaveBeenCalledWith("en");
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
    server.use(http.get(samples, () => HttpResponse.json(catalog)));
    server.use(http.get(samples, () => HttpResponse.error(), { once: true }));
    renderSamples();

    expect(
      await screen.findByText("The discipline samples couldn't be loaded."),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("heading", { name: "Nosework" }),
    ).toBeInTheDocument();
  });

  it("says so when the catalog is empty", async () => {
    server.use(http.get(samples, () => HttpResponse.json({ categories: [] })));
    renderSamples();

    expect(
      await screen.findByText("There are no discipline samples yet."),
    ).toBeInTheDocument();
  });
});
