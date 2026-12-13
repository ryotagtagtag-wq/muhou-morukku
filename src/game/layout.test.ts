import { describe, it, expect } from "vitest";
import { PIN_POSITIONS } from "./layout";

describe("PIN_POSITIONS", () => {
  it("12本のピンが1〜12の番号で揃っている", () => {
    const nums = PIN_POSITIONS.map((p) => p.n).sort((a, b) => a - b);
    expect(nums).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });
});
