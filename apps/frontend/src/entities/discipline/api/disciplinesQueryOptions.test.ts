import { QueryClient } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";

import { endpoint } from "@/test/endpoint";
import { server } from "@/test/msw";

import { disciplineQueryOptions } from "./disciplinesQueryOptions";

const detail = (steps: unknown) => ({
  id: "d1",
  name: "Obedience",
  description: null,
  category: null,
  catalogKey: null,
  dogs: [],
  dogCount: 0,
  goals: [
    {
      id: "g1",
      name: "Recall",
      criterion: null,
      dogs: [],
      dogCount: 0,
      exercises: [
        { id: "e1", name: "Recall", procedure: null, steps, dogCount: 0 },
      ],
    },
  ],
});

describe("discipline detail query", () => {
  let client: QueryClient;
  beforeEach(() => {
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  it("parses exercise steps from the response", async () => {
    const step = { id: "f383d1a2-c606-4a11-8af1-fb0e995b2341", text: "Call." };
    server.use(
      http.get(endpoint("disciplines/d1"), () =>
        HttpResponse.json(detail([step])),
      ),
    );
    const data = await client.fetchQuery(disciplineQueryOptions("u1", "d1"));
    expect(data.goals[0]!.exercises[0]!.steps).toEqual([step]);
  });

  it("rejects steps stored as anything but a list", async () => {
    server.use(
      http.get(endpoint("disciplines/d1"), () =>
        HttpResponse.json(detail({ text: "Call." })),
      ),
    );
    const query = disciplineQueryOptions("u1", "d1");
    await expect(client.fetchQuery(query)).rejects.toBeInstanceOf(ZodError);
    expect(client.getQueryData(query.queryKey)).toBeUndefined();
  });
});
