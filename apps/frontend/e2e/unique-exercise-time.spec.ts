import { randomUUID } from "node:crypto";

import { create, signIn } from "./api";
import { credentials, expect, test } from "./fixtures";
import { ensurePlus } from "./subscription";

// #156: the API and the database, not mocks, keep one exercise per dog and time.
test("a dog never gets the same exercise twice at the same time", async () => {
  const owner = await signIn(credentials);
  await ensurePlus(owner);
  const timeZone = "Europe/Prague";
  const suffix = randomUUID();
  const day = new Date(Date.now() + 3 * 86_400_000);
  const at = (hours: number) =>
    new Date(new Date(day).setHours(hours, 0, 0, 0)).toISOString();

  const dog = await create(owner, "dogs", { name: `E2E dog ${suffix}` });
  const discipline = await create(owner, "disciplines", {
    name: `E2E discipline ${suffix}`,
  });
  try {
    const goal = await create(owner, `disciplines/${discipline}/goals`, {
      name: "E2E goal",
    });
    const exercise = await create(owner, `goals/${goal}/exercises`, {
      name: "E2E exercise",
    });
    const assigned = `dogs/${dog}/disciplines/${discipline}`;
    expect((await owner.post(assigned)).ok(), "Assign discipline").toBeTruthy();
    expect(
      (
        await owner.post(`${assigned}/goals`, {
          data: { goalId: goal, exerciseIds: [exercise] },
        })
      ).ok(),
      "Assign goal and exercise",
    ).toBeTruthy();
    const schedule = (startsAt: string) =>
      owner.post("events", {
        data: {
          dogId: dog,
          timeZone,
          exercises: [{ exerciseId: exercise, startsAt, durationMinutes: 30 }],
        },
      });

    expect((await schedule(at(10))).status()).toBe(201);
    const duplicate = await schedule(at(10));
    expect(duplicate.status()).toBe(409);
    expect(await duplicate.json()).toMatchObject({ code: "duplicateTime" });
    expect((await schedule(at(15))).status()).toBe(201);

    const from = new Date(new Date(day).setHours(0, 0, 0, 0)).toISOString();
    const to = new Date(new Date(day).setHours(24, 0, 0, 0)).toISOString();
    const events = (await (
      await owner.get(`events?from=${from}&to=${to}`)
    ).json()) as { exerciseId: string | null; startsAt: string }[];
    const times = events
      .filter((event) => event.exerciseId === exercise)
      .map((event) => event.startsAt)
      .sort();
    expect(times).toEqual([at(10), at(15)]);
  } finally {
    // Cascades remove the goal, exercise and scheduled exercises.
    for (const path of [`dogs/${dog}`, `disciplines/${discipline}`]) {
      expect((await owner.delete(path)).ok(), `Cleanup ${path}`).toBeTruthy();
    }
    await owner.dispose();
  }
});
