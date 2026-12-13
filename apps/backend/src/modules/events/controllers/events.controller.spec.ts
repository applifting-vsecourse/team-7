import { ConflictException, type INestApplication } from "@nestjs/common";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { Test } from "@nestjs/testing";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { EventsService } from "@/modules/events/services/events.service";
import { getSessionFromRequest } from "@/shared/auth/utils/get-session-from-request";
import { EventsController } from "./events.controller";

vi.mock("@/shared/auth/providers/better-auth.provider", async () => {
  const { Inject } = await import("@nestjs/common");
  return { InjectBetterAuth: Inject("BetterAuth") };
});
vi.mock("@/shared/auth/utils/get-session-from-request", () => ({
  getSessionFromRequest: vi.fn(),
}));

describe("events HTTP API", () => {
  let app: INestApplication;
  let url: string;
  const events = {
    list: vi.fn(),
    schedule: vi.fn(),
    move: vi.fn(),
    discard: vi.fn(),
    undo: vi.fn(),
  };
  const timeZone = "Europe/Prague";
  const startsAt = "2026-12-30T09:00:00Z";
  const time = { startsAt, durationMinutes: 20 };
  const token = "5d3fb863-0636-4617-9482-a6f7a359cd82";

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [EventsController],
      providers: [
        { provide: EventsService, useValue: events },
        { provide: "BetterAuth", useValue: {} },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.listen(0, "127.0.0.1");
    url = `${await app.getUrl()}/events`;
  });

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getSessionFromRequest).mockResolvedValue({
      user: { id: "owner", role: "user", emailVerified: true },
    } as NonNullable<Awaited<ReturnType<typeof getSessionFromRequest>>>);
  });

  function send(path: string, method: "POST" | "PATCH", body?: unknown) {
    return fetch(`${url}${path}`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  it("passes the list range and session owner to the service", async () => {
    const range = { from: "2026-12-28", to: "2027-01-04" };
    events.list.mockResolvedValue([]);
    const response = await fetch(`${url}?${new URLSearchParams(range)}`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([]);
    expect(events.list).toHaveBeenCalledExactlyOnceWith("owner", range);
  });

  it("schedules the validated exercises for the session owner", async () => {
    const input = {
      dogId: "dog",
      timeZone,
      exercises: [{ exerciseId: "exercise", ...time }],
    };
    events.schedule.mockResolvedValue({ count: 1 });
    const response = await send("", "POST", input);
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ count: 1 });
    expect(events.schedule).toHaveBeenCalledExactlyOnceWith("owner", input);
    expect((await send("", "POST", { ...input, userId: "other" })).status).toBe(
      400,
    );
    expect(events.schedule).toHaveBeenCalledTimes(1);
  });

  it("reopens a session and passes its undo token back to the service", async () => {
    events.discard.mockResolvedValue({ token, count: 1 });
    events.undo.mockResolvedValue({ restored: true });
    const reopened = await send("/session/reopen", "POST");
    expect(reopened.status).toBe(201);
    expect(await reopened.json()).toEqual({ token, count: 1 });
    expect(events.discard).toHaveBeenCalledExactlyOnceWith(
      "owner",
      "session",
      "reopen",
    );
    const undone = await send("/session/undo", "POST", { token });
    expect(undone.status).toBe(201);
    expect(await undone.json()).toEqual({ restored: true });
    expect(events.undo).toHaveBeenCalledExactlyOnceWith(
      "owner",
      "session",
      token,
    );
  });

  it.each(["duplicateTime", "completed"])(
    "returns the move conflict code %s",
    async (code) => {
      events.move.mockRejectedValue(
        new ConflictException({ code, message: "Move failed" }),
      );
      const response = await send("/session/schedule", "PATCH", {
        ...time,
        timeZone,
      });
      expect(response.status).toBe(409);
      expect(await response.json()).toMatchObject({ code });
    },
  );

  it("publishes the session list and both move response shapes in Swagger", () => {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().build(),
    );
    expect(document.paths["/events"]?.get?.responses["200"]).toMatchObject({
      content: {
        "application/json": {
          schema: {
            type: "array",
            items: { $ref: "#/components/schemas/CalendarEventDto" },
          },
        },
      },
    });
    expect(
      document.paths["/events/{id}/schedule"]?.patch?.responses["200"],
    ).toMatchObject({
      content: {
        "application/json": {
          schema: {
            oneOf: [
              { $ref: "#/components/schemas/SessionResultDto" },
              { $ref: "#/components/schemas/EventUndoResponseDto" },
            ],
          },
        },
      },
    });
  });
});
