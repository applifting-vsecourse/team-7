import { describe, expect, it } from "vitest";
import { visibleVideo } from "@/shared/domain/event-videos";
import { UNDO_WINDOW_MS } from "@/shared/domain/undo-window";
import {
  hasHistory,
  isForeignKeyViolation,
  trainingHistory,
  undoKeepsResult,
} from "./training-history";

const now = new Date("2026-12-14T12:00:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();

describe("training history", () => {
  it("keeps recorded results and visible videos", () => {
    expect(trainingHistory.OR).toEqual([
      { deletedAt: null, completedAt: { not: null } },
      { deletedAt: null, videos: { some: visibleVideo } },
    ]);
  });

  it("counts only videos the handler sees", () => {
    expect(visibleVideo.status.notIn).toEqual(["failed", "deleting"]);
  });

  it("keeps a result while its undo window is open", () => {
    const result = { completedAt: ago(UNDO_WINDOW_MS * 3) };
    const row = (undoneAt: string) => ({
      undoState: { ...result, undoneAt },
      deletedAt: null,
    });
    expect(undoKeepsResult(row(ago(60_000)), now)).toBe(true);
    expect(undoKeepsResult(row(ago(UNDO_WINDOW_MS + 1)), now)).toBe(false);
  });

  it("lets an undo without a result go", () => {
    const state = { completedAt: null, undoneAt: ago(60_000) };
    expect(undoKeepsResult({ undoState: state, deletedAt: null }, now)).toBe(
      false,
    );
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
