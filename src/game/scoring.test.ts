import { describe, it, expect } from "vitest";
import {
  applyThrow,
  createPlayer,
  isWinner,
  scoreForFallen,
  TARGET,
} from "./scoring";

describe("scoreForFallen", () => {
  it("倒れなしは0点", () => {
    expect(scoreForFallen([])).toBe(0);
  });
  it("1本倒しは番号が得点", () => {
    expect(scoreForFallen([7])).toBe(7);
  });
  it("複数本は本数が得点", () => {
    expect(scoreForFallen([3, 9, 12])).toBe(3);
  });
  it("同じ番号の重複は1本として数える", () => {
    expect(scoreForFallen([5, 5])).toBe(5);
  });
  it("範囲外の番号は無視する", () => {
    expect(scoreForFallen([0, 13])).toBe(0);
  });
});

describe("applyThrow", () => {
  it("得点を加算しミス数をリセットする", () => {
    const p = { ...createPlayer("a", "A"), misses: 2 };
    const next = applyThrow(p, [10]);
    expect(next.score).toBe(10);
    expect(next.misses).toBe(0);
  });
  it("3回連続で倒せなければ0点に戻る", () => {
    let p = { ...createPlayer("a", "A"), score: 20 };
    p = applyThrow(p, []);
    p = applyThrow(p, []);
    expect(p.score).toBe(20);
    p = applyThrow(p, []);
    expect(p.score).toBe(0);
    expect(p.misses).toBe(0);
  });
  it("50点ちょうどで勝利", () => {
    const p = { ...createPlayer("a", "A"), score: 40 };
    const next = applyThrow(p, [10]);
    expect(next.score).toBe(TARGET);
    expect(isWinner(next)).toBe(true);
  });
  it("50点を超えたら25点に戻る", () => {
    const p = { ...createPlayer("a", "A"), score: 45 };
    const next = applyThrow(p, [9]);
    expect(next.score).toBe(25);
    expect(isWinner(next)).toBe(false);
  });
});
