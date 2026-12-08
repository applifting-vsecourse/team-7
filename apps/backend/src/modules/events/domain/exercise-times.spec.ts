import { describe, expect, it } from "vitest";
import { firstTakenTime } from "./exercise-times";

const at = (iso: string) => new Date(iso);

describe("firstTakenTime", () => {
  it("allows the same exercise at other times of the same day", () => {
    expect(
      firstTakenTime(
        [at("2026-12-10T07:00:00Z"), at("2026-12-10T17:00:00Z")],
        [at("2026-12-10T12:00:00Z")],
      ),
    ).toBeUndefined();
  });

  it("returns a time the dog already has the exercise at", () => {
    expect(
      firstTakenTime(
        [at("2026-12-10T07:00:00Z"), at("2026-12-10T12:00:00Z")],
        [at("2026-12-10T12:00:00Z")],
      ),
    ).toEqual(at("2026-12-10T12:00:00Z"));
  });

  it("returns a time repeated within the new dates", () => {
    expect(
      firstTakenTime(
        [at("2026-12-10T07:00:00Z"), at("2026-12-10T07:00:00Z")],
        [],
      ),
    ).toEqual(at("2026-12-10T07:00:00Z"));
  });
});
