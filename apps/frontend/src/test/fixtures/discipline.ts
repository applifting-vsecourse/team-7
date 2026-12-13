import type { z } from "zod";

import type { disciplineDetailSchema } from "@/entities/discipline/api/disciplinesQueryOptions";

export function createDisciplineDetail(): z.input<
  typeof disciplineDetailSchema
> {
  return {
    id: "d1",
    name: "Obedience",
    description: null,
    category: null,
    catalogKey: null,
    dogCount: 0,
    dogs: [],
    goals: [
      {
        id: "g1",
        name: "Recall",
        criterion: null,
        dogCount: 0,
        dogs: [],
        exercises: [
          { id: "e1", name: "Recall from play", procedure: null, dogCount: 0 },
          { id: "e2", name: "Recall from toy", procedure: null, dogCount: 0 },
        ],
      },
      {
        id: "g2",
        name: "Stay",
        criterion: null,
        dogCount: 0,
        dogs: [],
        exercises: [],
      },
    ],
  };
}
