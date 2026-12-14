import { describe, expect, it } from "vitest";
import { visibleVideo } from "@/shared/domain/event-videos";
import { UNDO_WINDOW_MS } from "@/shared/domain/undo-window";
import {
  hasHistory,
  isForeignKeyViolation,
  isTransactionTimeout,
  libraryDelete,
  trainingHistory,
  type UndoRow,
} from "./training-history";

const now = new Date("2026-12-14T12:00:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms);
const fresh = ago(60_000);
const expired = ago(UNDO_WINDOW_MS + 1);
const row = (
  id: string,
  { result = false, hasVideo = false, at = fresh, deleted = true } = {},
): UndoRow => ({
  id,
  undoState: {
    completedAt: result ? ago(UNDO_WINDOW_MS * 3).toISOString() : null,
    undoneAt: at.toISOString(),
  },
  deletedAt: deleted ? at : null,
  hasVideo,
});

describe("library delete", () => {
  it("refuses an item with recorded history and deletes nothing", () => {
    expect(libraryDelete(true, [row("planned")], now)).toEqual({
      hasHistory: true,
      deletableUndoIds: [],
    });
  });

  it("deletes an untrained item together with undos of plain plans", () => {
    expect(libraryDelete(false, [row("planned")], now)).toEqual({
      hasHistory: false,
      deletableUndoIds: ["planned"],
    });
  });

  it("keeps a deleted session whose result can still be undone", () => {
    expect(libraryDelete(false, [row("s", { result: true })], now)).toEqual({
      hasHistory: true,
      deletableUndoIds: [],
    });
  });

  it("keeps a cleared result while its undo is open", () => {
    const cleared = row("s", { result: true, deleted: false });
    expect(libraryDelete(false, [cleared], now).hasHistory).toBe(true);
  });

  it("keeps a deleted session with videos while its undo is open", () => {
    const filmed = row("s", { hasVideo: true });
    expect(libraryDelete(false, [filmed], now).hasHistory).toBe(true);
  });

  it("lets results and videos go once the undo expired", () => {
    const old = [
      row("result", { result: true, at: expired }),
      row("video", { hasVideo: true, at: expired }),
    ];
    expect(libraryDelete(false, old, now)).toEqual({
      hasHistory: false,
      deletableUndoIds: ["result", "video"],
    });
  });

  it("answers 409 with a code the client can tell apart", () => {
    expect(hasHistory().getStatus()).toBe(409);
    expect(hasHistory().getResponse()).toMatchObject({ code: "hasHistory" });
  });

  it("finds recorded results and visible videos on sessions not deleted", () => {
    expect(trainingHistory.OR).toEqual([
      { deletedAt: null, completedAt: { not: null } },
      { deletedAt: null, videos: { some: visibleVideo } },
    ]);
  });

  it("hides exactly failed videos and ones being deleted", () => {
    expect(visibleVideo).toEqual({
      status: { notIn: ["failed", "deleting"] },
    });
  });

  it("recognises a transaction that timed out", () => {
    expect(isTransactionTimeout({ code: "P2028" })).toBe(true);
    expect(isTransactionTimeout({ code: "P2003" })).toBe(false);
    expect(isTransactionTimeout(null)).toBe(false);
  });

  it("recognises the restricted foreign key", () => {
    expect(isForeignKeyViolation({ code: "P2003" })).toBe(true);
    expect(isForeignKeyViolation({ code: "P2002" })).toBe(false);
    expect(isForeignKeyViolation(null)).toBe(false);
    expect(isForeignKeyViolation(new Error("boom"))).toBe(false);
  });
});
