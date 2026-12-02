import { randomUUID } from "node:crypto";

import { createPlusSubscription } from "../src/test/fixtures/subscription";
import { credentials, expect, test } from "./fixtures";

const exerciseName = "Recall with a long step list";

test.beforeEach(async ({ page, login, app, calendar }) => {
  const startsAt = new Date();
  startsAt.setHours(12, 0, 0, 0);
  // Read-only API fixtures keep this layout regression independent of account
  // data, and exercise the maximum supported list without creating trainings.
  await page.route("**/api/events?*", (route) =>
    route.fulfill({
      json: [
        {
          id: "layout-event",
          kind: "exercise",
          dogId: "layout-dog",
          startsAt: startsAt.toISOString(),
          durationMinutes: 15,
          rating: null,
          note: null,
          completedAt: null,
          paused: false,
          hasVideo: false,
          dog: { id: "layout-dog", name: "Mája", avatarVersion: null },
          exercise: {
            id: "layout-exercise",
            name: exerciseName,
            procedure:
              "Practice recall away from a toy, then reward the dog with a game of tug. ".repeat(
                12,
              ),
            steps: Array.from({ length: 30 }, (_, index) => ({
              id: randomUUID(),
              text: `Step ${index + 1}: Call the dog once, reward the successful recall, and allow a short break before the next attempt.`,
            })),
            goal: {
              id: "layout-goal",
              name: "Reliable recall",
              discipline: { id: "layout-discipline", name: "Obedience" },
            },
          },
        },
      ],
    }),
  );
  await page.route("**/api/users/me/subscription", (route) =>
    route.fulfill({ json: createPlusSubscription() }),
  );
  await page.route(
    "**/api/dogs/layout-dog/sessions/layout-event/videos",
    (route) => route.fulfill({ json: [] }),
  );
  await login.signIn(credentials.email, credentials.password);
  await expect(app.overviewHeading).toBeVisible();
  await page.goto("/calendar?lng=en");
  await calendar.openTraining(exerciseName).click();
  await expect(calendar.trainingDialog(exerciseName)).toBeVisible();
});

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 1024, height: 480 },
]) {
  test.describe(`completion dialog at ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport });

    test("keeps the title and completion button on screen while the body scrolls", async ({
      page,
      calendar,
    }, testInfo) => {
      const dialog = calendar.trainingDialog(exerciseName);
      const heading = dialog.getByRole("heading", { name: exerciseName });
      const complete = calendar.complete(exerciseName);
      await expect
        .poll(async () => {
          const bounds = await dialog.boundingBox();
          return bounds ? bounds.y + bounds.height : Infinity;
        })
        .toBeLessThanOrEqual(viewport.height);
      await expect(heading).toBeInViewport({ ratio: 1 });
      await expect(complete).toBeInViewport({ ratio: 1 });
      const body = dialog.locator(".modal__body");
      expect(
        await body.evaluate(
          (element) => element.scrollHeight > element.clientHeight,
        ),
      ).toBe(true);
      await body.evaluate((element) => {
        element.scrollTop = element.scrollHeight;
      });
      await expect(calendar.note(exerciseName)).toBeInViewport({ ratio: 1 });
      await expect(heading).toBeInViewport({ ratio: 1 });
      await expect(complete).toBeInViewport({ ratio: 1 });
      await page.screenshot({
        path: testInfo.outputPath("completion-dialog.png"),
      });
    });
  });
}

test.describe("completion dialog on a phone", () => {
  test.use({ viewport: { width: 390, height: 600 } });

  test("scrolls the whole dialog to reach the note and completion button", async ({
    page,
    calendar,
  }, testInfo) => {
    const dialog = calendar.trainingDialog(exerciseName);
    const body = dialog.locator(".modal__body");
    expect(
      await body.evaluate(
        (element) => element.scrollHeight > element.clientHeight,
      ),
    ).toBe(false);
    const complete = calendar.complete(exerciseName);
    await complete.scrollIntoViewIfNeeded();
    await expect(complete).toBeInViewport({ ratio: 1 });
    await expect(calendar.note(exerciseName)).toBeInViewport({ ratio: 1 });
    await page.screenshot({
      path: testInfo.outputPath("completion-dialog-phone.png"),
    });
  });
});
