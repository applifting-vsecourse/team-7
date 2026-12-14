import {
  type APIRequestContext,
  expect,
  test as base,
  type Page,
  type Response,
} from "@playwright/test";
import { randomUUID } from "node:crypto";
import process from "node:process";

import { AppPage } from "./pom/app.page";
import { CalendarPage } from "./pom/calendar.page";
import { DisciplinePage } from "./pom/discipline.page";
import { DogDisciplinePage } from "./pom/dog-discipline.page";
import { DogPage } from "./pom/dog.page";
import { LoginPage } from "./pom/login.page";
import { OverviewPage } from "./pom/overview.page";
import { ensurePlus } from "./subscription";

export const credentials = {
  email: process.env.E2E_USER_EMAIL ?? "caffeinatedduck@example.com",
  password: process.env.E2E_USER_PASSWORD ?? "password1",
};

type Fixtures = {
  login: LoginPage;
  app: AppPage;
  dog: DogPage;
  discipline: DisciplinePage;
  dogDiscipline: DogDisciplinePage;
  calendar: CalendarPage;
  overview: OverviewPage;
  training: { dog: string; discipline: string; goal: string; exercise: string };
};

export const test = base.extend<Fixtures>({
  login: async ({ page }, provide) => {
    await provide(new LoginPage(page));
  },
  app: async ({ page }, provide) => {
    await provide(new AppPage(page));
  },
  dog: async ({ page }, provide) => {
    await provide(new DogPage(page));
  },
  discipline: async ({ page }, provide) => {
    await provide(new DisciplinePage(page));
  },
  dogDiscipline: async ({ page }, provide) => {
    await provide(new DogDisciplinePage(page));
  },
  calendar: async ({ page }, provide) => {
    await provide(new CalendarPage(page));
  },
  overview: async ({ page }, provide) => {
    await provide(new OverviewPage(page));
  },
  training: async ({ page, login, app }, provide) => {
    const suffix = randomUUID();
    const names = {
      dog: `E2E dog ${suffix}`,
      discipline: `E2E discipline ${suffix}`,
      goal: `E2E goal ${suffix}`,
      exercise: `E2E exercise ${suffix}`,
    };
    // Capture only root resources created by this test. Use the real response
    // URL so cleanup works with both the dev proxy and CI's direct API URL.
    const created: Promise<string | undefined>[] = [];
    const capture = (response: Response) => {
      if (
        response.request().method() !== "POST" ||
        !response.ok() ||
        !/\/api\/(dogs|disciplines)$/.test(new URL(response.url()).pathname)
      ) {
        return;
      }
      created.push(
        response
          .json()
          .then((body: { id: string; name: string }) =>
            body.name === names.dog || body.name === names.discipline
              ? `${response.url()}/${body.id}`
              : undefined,
          ),
      );
    };
    page.on("response", capture);
    try {
      await login.signIn(credentials.email, credentials.password);
      await expect(app.overviewHeading).toBeVisible();
      const upgraded = await ensurePlus(page.request);
      if ((await removeStaleDogs(page.request)) || upgraded) {
        await page.reload();
        await expect(app.overviewHeading).toBeVisible();
      }
      await provide(names);
    } finally {
      page.off("response", capture);
      const urls = (await Promise.all(created)).filter(
        (url) => url !== undefined,
      );
      // Dogs go first: their cascade removes the trainings, so a library
      // discipline with history (409 otherwise) becomes deletable.
      urls.sort(
        (a, b) => Number(b.includes("/dogs/")) - Number(a.includes("/dogs/")),
      );
      for (const url of urls) {
        const response = await page.request.delete(url);
        expect(
          response.ok(),
          `Cleanup failed: ${response.url()} (${response.status()})`,
        ).toBeTruthy();
      }
    }
  },
});

export { expect };

/**
 * Parallel workers fill the Plus dog limit, so a dog left behind by an
 * interrupted run blocks adding one. Only dogs older than any running test
 * are removed, never those of the other workers.
 */
async function removeStaleDogs(request: APIRequestContext) {
  const url = "http://localhost:4050/api/dogs";
  const response = await request.get(url);
  expect(response.ok(), "Load test account dogs").toBeTruthy();
  const dogs = (await response.json()) as {
    id: string;
    name: string;
    createdAt: string;
  }[];
  const cutoff = Date.now() - 5 * 60_000;
  const stale = dogs.filter(
    (dog) =>
      dog.name.startsWith("E2E dog ") &&
      new Date(dog.createdAt).getTime() < cutoff,
  );
  for (const dog of stale) {
    const removed = await request.delete(`${url}/${dog.id}`);
    // Another worker may have removed it first.
    expect(
      removed.ok() || removed.status() === 404,
      `Removing stale ${dog.name} failed (${removed.status()})`,
    ).toBeTruthy();
  }
  return stale.length > 0;
}

/** A new dog training a new discipline with one goal and one exercise. */
export async function trainingPlan(
  page: Page,
  {
    app,
    dog,
    discipline,
  }: { app: AppPage; dog: DogPage; discipline: DisciplinePage },
  names: { dog: string; discipline: string; goal: string; exercise: string },
) {
  await dog.create(names.dog);
  const dogUrl = page.url();
  await app.disciplinesLink.click();
  await discipline.create(names.discipline, "Recall and focus training");
  await discipline.createGoal(names.goal, "Three successful recalls in a row");
  await discipline.createExercise(
    names.goal,
    names.exercise,
    "Recall from play",
  );
  await discipline.assign(names.dog);
  return dogUrl;
}
