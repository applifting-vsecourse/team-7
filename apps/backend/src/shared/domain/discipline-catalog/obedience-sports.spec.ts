import { expect, it } from "vitest";
import { obedienceSports } from "./obedience-sports";

it("keeps obedience disciplines addressable by unique keys and localized in both languages", () => {
  const disciplines = obedienceSports.disciplines;
  expect(disciplines.length).toBeGreaterThan(0);
  expect(new Set(disciplines.map(({ key }) => key)).size).toBe(
    disciplines.length,
  );
  for (const { name, description, goals } of disciplines) {
    expect(goals.length).toBeGreaterThan(0);
    for (const lang of ["cs", "en"] as const) {
      expect(name[lang].trim()).not.toBe("");
      expect(description[lang].trim()).not.toBe("");
      for (const goal of goals) {
        expect(goal.name[lang].trim()).not.toBe("");
        expect(goal.exercises.length).toBeGreaterThan(0);
        for (const exercise of goal.exercises) {
          expect(exercise.name[lang].trim()).not.toBe("");
        }
      }
    }
  }
});
