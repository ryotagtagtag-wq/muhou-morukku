import * as Matter from "matter-js";
import { CANVAS_W, CANVAS_H, PIN_POSITIONS } from "./layout";

const { Engine, Bodies, Composite, Body } = Matter;

// 物理の固定ステップ幅（ms）。Matter.js は delta 単位で積分するため、
// フレーム間隔に依存しないよう固定値で進める。
const FIXED_DT = 16;

// ピンが「倒れた」とみなす傾き角度の閾値（度）。
// 実機調整を想定して定数として切り出している。
export const FALLEN_ANGLE_DEG = 30;
export const FALLEN_ANGLE_RAD = (FALLEN_ANGLE_DEG * Math.PI) / 180;

// ボールが停止したとみなす基準。
// 速度がこの閾値以下が STOP_DURATION_MS 続くと停止判定とする。
export const STOP_SPEED_THRESHOLD = 0.3; // 単位/ステップ（≈19px/s）
export const STOP_DURATION_MS = 600; // ms

const PIN_W = 24;
const PIN_H = 76;
const SUPPORT_H = 6;
const BALL_R = 15;
const BALL_START = { x: CANVAS_W / 2, y: CANVAS_H - 25 };

/** 純粋関数：傾き角度から倒れ判定。単体テスト対象。 */
export function isFallenByAngle(angle: number): boolean {
  return Math.abs(angle) >= FALLEN_ANGLE_RAD;
}

/**
 * Matter.js による物理判定層。React に依存しない。
 *
 * ピン12本（layout.ts の座標）、ピンを直立させるための見えない支持体、
 * 地面（レーン）、ボールを剛体として保持し、
 * step() で1ステップ進め、getFallenPins() で現在の倒れピン番号を返す。
 */
export class PhysicsEngine {
  private readonly engine: Matter.Engine;
  private readonly world: Matter.World;
  private readonly pins = new Map<number, Matter.Body>();
  private readonly ball: Matter.Body;
  private stoppedSince: number | null = null;
  private accumulator = 0;
  private simTime = 0;

  constructor() {
    this.engine = Engine.create();
    this.engine.gravity.x = 0;
    this.engine.gravity.y = 1;
    this.engine.gravity.scale = 0.0025;
    this.world = this.engine.world;

    const ground = Bodies.rectangle(
      CANVAS_W / 2,
      CANVAS_H - 5,
      CANVAS_W,
      10,
      { isStatic: true, label: "ground" },
    );

    for (const p of PIN_POSITIONS) {
      const pin = Bodies.rectangle(p.x, p.y, PIN_W, PIN_H, {
        density: 0.0005,
        restitution: 0.3,
        friction: 0.6,
        frictionAir: 0.005,
        label: `pin-${p.n}`,
      });
      // ピン底面のすぐ下に見えない支持体を置き、何も当たらなければ
      // 永久に直立を保つようにする（support は衝突判定のみで描画しない）。
      // 幅をピンと同じにして、ピン間の隙間をボールが通り抜けられるようにする。
      const support = Bodies.rectangle(
        p.x,
        p.y + PIN_H / 2 + SUPPORT_H / 2,
        PIN_W,
        SUPPORT_H,
        { isStatic: true, label: `support-${p.n}` },
      );
      this.pins.set(p.n, pin);
      Composite.add(this.world, [pin, support]);
    }

    this.ball = Bodies.circle(BALL_START.x, BALL_START.y, BALL_R, {
      density: 0.002,
      restitution: 0.15,
      friction: 0.9,
      frictionAir: 0.005,
      label: "ball",
    });

    Composite.add(this.world, [ground, this.ball]);
  }

  /** 与えられたデルタ時間(ms)で物理を1ステップ進める。 */
  step(deltaMs: number): void {
    this.accumulator += Math.min(deltaMs, 50);

    let stepped = 0;
    while (this.accumulator >= FIXED_DT && stepped < 4) {
      Engine.update(this.engine, FIXED_DT, 1);
      this.accumulator -= FIXED_DT;
      this.simTime += FIXED_DT;
      stepped++;
    }

    const ball = this.ball;
    const outOfBounds =
      ball.position.x < -50 ||
      ball.position.x > CANVAS_W + 50 ||
      ball.position.y > CANVAS_H + 100;

    if (ball.speed <= STOP_SPEED_THRESHOLD || outOfBounds) {
      if (this.stoppedSince === null) {
        this.stoppedSince = this.simTime;
      }
    } else {
      this.stoppedSince = null;
    }
  }

  /** 現在倒れているピンの番号を昇順で返す。 */
  getFallenPins(): number[] {
    const out: number[] = [];
    this.pins.forEach((body, n) => {
      if (isFallenByAngle(body.angle)) {
        out.push(n);
      }
    });
    return out.sort((a, b) => a - b);
  }

  /** ピンの剛体マップ（テスト用）。 */
  getPinBodies(): ReadonlyMap<number, Matter.Body> {
    return this.pins;
  }

  /** ボールの剛体（描画用）。 */
  getBallBody(): Matter.Body {
    return this.ball;
  }

  /** ボールを初期位置に戻し、与えられた初速(単位/秒)で投擲する。 */
  throwBall(vx: number, vy: number): void {
    const scale = FIXED_DT / 1000;
    Body.setPosition(this.ball, BALL_START);
    Body.setVelocity(this.ball, { x: vx * scale, y: vy * scale });
    this.stoppedSince = null;
  }

  /** ボールが停止しているか。 */
  isBallStopped(): boolean {
    return (
      this.stoppedSince !== null &&
      this.simTime - this.stoppedSince >= STOP_DURATION_MS
    );
  }

  /** 全ピンを layout.ts の初期位置・角度に戻す。 */
  resetPins(): void {
    this.pins.forEach((body, n) => {
      const p = PIN_POSITIONS.find((x) => x.n === n)!;
      Body.setPosition(body, { x: p.x, y: p.y });
      Body.setAngle(body, 0);
      Body.setVelocity(body, { x: 0, y: 0 });
      Body.setAngularVelocity(body, 0);
    });
    this.stoppedSince = null;
  }

  /** 物理エンジンを破棄する（useEffect クリーンアップ等で呼ぶ）。 */
  destroy(): void {
    Composite.clear(this.world, true);
    Engine.clear(this.engine);
    this.pins.clear();
  }
}
