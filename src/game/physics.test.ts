import { describe, it, expect } from "vitest";
import {
  PhysicsEngine,
  FALLEN_ANGLE_DEG,
  FALLEN_ANGLE_RAD,
  isFallenByAngle,
} from "./physics";
import { Body } from "matter-js";

const deg = (d: number): number => (d * Math.PI) / 180;

describe("isFallenByAngle", () => {
  it("0度（直立）は倒れではない", () => {
    expect(isFallenByAngle(0)).toBe(false);
  });
  it("閾値未満は倒れではない", () => {
    expect(isFallenByAngle(deg(FALLEN_ANGLE_DEG - 1))).toBe(false);
  });
  it("閾値ちょうどは倒れである（境界値）", () => {
    expect(isFallenByAngle(FALLEN_ANGLE_RAD)).toBe(true);
  });
  it("閾値を超えると倒れである", () => {
    expect(isFallenByAngle(deg(FALLEN_ANGLE_DEG + 1))).toBe(true);
  });
  it("マイナス方向の閾値超過も倒れである", () => {
    expect(isFallenByAngle(-FALLEN_ANGLE_RAD)).toBe(true);
  });
  it("横倒し（90度）は倒れである", () => {
    expect(isFallenByAngle(deg(90))).toBe(true);
  });
});

describe("PhysicsEngine", () => {
  it("ピンは12本生成され、番号は1〜12", () => {
    const engine = new PhysicsEngine();
    const bodies = engine.getPinBodies();
    expect(bodies.size).toBe(12);
    expect([...bodies.keys()].sort((a, b) => a - b)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ]);
    engine.destroy();
  });

  it("初期状態では倒れピンは空", () => {
    const engine = new PhysicsEngine();
    expect(engine.getFallenPins()).toEqual([]);
    engine.destroy();
  });

  it("角度が閾値を超えたピンを倒れとして返す", () => {
    const engine = new PhysicsEngine();
    const body = engine.getPinBodies().get(5)!;
    Body.setAngle(body, deg(45));
    engine.step(16);
    expect(engine.getFallenPins()).toEqual([5]);
    engine.destroy();
  });

  it("閾値未満の傾きは倒れに含めない", () => {
    const engine = new PhysicsEngine();
    const body = engine.getPinBodies().get(3)!;
    Body.setAngle(body, deg(FALLEN_ANGLE_DEG - 5));
    engine.step(16);
    expect(engine.getFallenPins()).toEqual([]);
    engine.destroy();
  });

  it("resetPins でピンを直立に戻せる", () => {
    const engine = new PhysicsEngine();
    const body = engine.getPinBodies().get(7)!;
    Body.setAngle(body, deg(80));
    engine.resetPins();
    expect(engine.getFallenPins()).toEqual([]);
    expect(body.angle).toBe(0);
    engine.destroy();
  });

  it("ピンは重力下でもしばらく直立を保つ（安定性）", () => {
    const engine = new PhysicsEngine();
    for (let i = 0; i < 400; i++) {
      engine.step(16);
    }
    const fallen = engine.getFallenPins();
    expect(fallen).toEqual([]);
    engine.destroy();
  });

  it("投擲後にボールが停止すること", () => {
    const engine = new PhysicsEngine();
    engine.throwBall(400, -200);
    expect(engine.isBallStopped()).toBe(false);
    for (let i = 0; i < 1200; i++) {
      engine.step(16);
      if (engine.isBallStopped()) break;
    }
    expect(engine.isBallStopped()).toBe(true);
    engine.destroy();
  });
});
