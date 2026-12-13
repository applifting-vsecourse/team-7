import { expect, it } from "vitest";
import { toDisciplineDetail } from "./discipline-details";

it("counts assignments of locked dogs while hiding their identities", () => {
  const visible = { id: "first", name: "Rex" };
  const locked = { id: "second", name: "Bára" };
  const timestamp = new Date("2026-12-13");
  const row = {
    id: "discipline",
    userId: "owner",
    name: "Obedience",
    description: null,
    category: null,
    catalogKey: null,
    createdAt: timestamp,
    updatedAt: timestamp,
    goals: [
      {
        id: "goal",
        disciplineId: "discipline",
        name: "Recall",
        criterion: null,
        createdAt: timestamp,
        updatedAt: timestamp,
        exercises: [],
        dogs: [
          { dog: visible, status: "completed", _count: { exercises: 3 } },
          { dog: locked, status: "paused", _count: { exercises: 2 } },
        ],
      },
    ],
  } satisfies Parameters<typeof toDisciplineDetail>[0];

  const result = toDisciplineDetail(row, (id) => id === visible.id);
  expect(result).toMatchObject({
    dogCount: 2,
    dogs: [
      { ...visible, goalCount: 1, completedGoalCount: 1, exerciseCount: 3 },
    ],
    goals: [{ dogCount: 2, dogs: [visible] }],
  });
});
