import { describe, expect, it } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import { visibleVideo } from "@/shared/domain/event-videos";
import {
  hasHistory,
  isForeignKeyViolation,
  trainingHistory,
} from "./training-history";

describe("training history", () => {
  it("keeps results, results waiting for undo and visible videos", () => {
    expect(trainingHistory.OR).toEqual([
      { deletedAt: null, completedAt: { not: null } },
      {
        undoToken: { not: null },
        undoState: { path: ["completedAt"], not: Prisma.JsonNull },
      },
      { deletedAt: null, videos: { some: visibleVideo } },
    ]);
  });

  it("counts only videos the handler sees", () => {
    expect(visibleVideo.status.notIn).toEqual(["failed", "deleting"]);
  });

  it("answers 409 with a code the client can tell apart", () => {
    expect(hasHistory().getStatus()).toBe(409);
    expect(hasHistory().getResponse()).toMatchObject({ code: "hasHistory" });
  });

  it("recognises the restricted foreign key", () => {
    expect(isForeignKeyViolation({ code: "P2003" })).toBe(true);
    expect(isForeignKeyViolation({ code: "P2002" })).toBe(false);
    expect(isForeignKeyViolation(null)).toBe(false);
    expect(isForeignKeyViolation(new Error("boom"))).toBe(false);
  });
});
