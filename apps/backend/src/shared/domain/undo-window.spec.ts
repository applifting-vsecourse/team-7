import { describe, expect, it } from "vitest";
import { UNDO_WINDOW_MS, undoExpired } from "./undo-window";

const now = new Date("2026-12-14T12:00:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms);

describe("undo window", () => {
  it("lasts 24 hours from the change stored in the snapshot", () => {
    expect(UNDO_WINDOW_MS).toBe(24 * 60 * 60 * 1000);
    const at = (ms: number) => ({ undoneAt: ago(ms).toISOString() });
    expect(undoExpired(at(UNDO_WINDOW_MS), null, now)).toBe(false);
    expect(undoExpired(at(UNDO_WINDOW_MS + 1), null, now)).toBe(true);
  });

  it("falls back to the deletion time of older snapshots", () => {
    expect(undoExpired({}, ago(60_000), now)).toBe(false);
    expect(undoExpired({}, ago(UNDO_WINDOW_MS + 1), now)).toBe(true);
  });

  it("prefers the stored time over the deletion time", () => {
    const state = { undoneAt: ago(UNDO_WINDOW_MS + 1).toISOString() };
    expect(undoExpired(state, ago(60_000), now)).toBe(true);
  });

  it("treats an undo without a known time as expired", () => {
    expect(undoExpired(null, null, now)).toBe(true);
    expect(undoExpired({ undoneAt: "garbage" }, null, now)).toBe(true);
  });
});
