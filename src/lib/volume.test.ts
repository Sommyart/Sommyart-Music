import { describe, it, expect } from "vitest";
import { MAX_BOOST, positionToLevel, levelToPosition } from "./volume";

describe("volume slider", () => {
  it("goes up to 400%", () => {
    expect(MAX_BOOST).toBe(4);
    expect(positionToLevel(1)).toBe(4);
  });
  it("keeps 100% in the middle", () => {
    expect(positionToLevel(0.5)).toBe(1);
    expect(levelToPosition(1)).toBe(0.5);
  });
  it("round-trips", () => {
    for (const l of [0, 0.25, 0.8, 1, 1.5, 2, 3, 4]) expect(positionToLevel(levelToPosition(l))).toBeCloseTo(l, 10);
  });
  it("clamps out-of-range input", () => {
    expect(positionToLevel(-1)).toBe(0);
    expect(positionToLevel(5)).toBe(4);
    expect(levelToPosition(9)).toBe(1);
  });
});
