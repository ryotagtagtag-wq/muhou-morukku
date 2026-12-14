import { useEffect, useRef, type MouseEvent } from "react";
import { CANVAS_W, CANVAS_H, PIN_RADIUS, PIN_POSITIONS } from "../game/layout";
import { PhysicsEngine, FALLEN_ANGLE_RAD } from "../game/physics";

const PIN_W = 24;
const PIN_H = 76;
const BALL_R = 15;

// ドラッグ距離(px)に乗じて初速(単位/秒)を決める倍率。実機調整の前提。
const THROW_SCALE = 7;

type Mode = "physics" | "tap";

type Props = {
  mode: Mode;
  fallen: number[];
  onToggle: (n: number) => void;
  onThrowComplete?: (fallen: number[]) => void;
  enabled?: boolean;
};

export function GameCanvas({
  mode,
  fallen,
  onToggle,
  onThrowComplete,
  enabled = true,
}: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const cbRef = useRef(onThrowComplete);
  cbRef.current = onThrowComplete;
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = CANVAS_W * dpr;
    canvas.height = CANVAS_H * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (mode !== "physics") {
      drawTap(ctx);
      return;
    }

    let animId = 0;
    let lastTime = performance.now();
    const engine = new PhysicsEngine();
    const drag = { start: { x: 0, y: 0 }, cur: { x: 0, y: 0 }, active: false };
    let throwing = false;
    let needsReset = false;
    let reported = false;

    const getPos = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left) * (CANVAS_W / rect.width),
        y: (e.clientY - rect.top) * (CANVAS_H / rect.height),
      };
    };

    const drawPin = (body: { angle: number; position: { x: number; y: number } }, n: number) => {
      const down = Math.abs(body.angle) >= FALLEN_ANGLE_RAD;
      ctx.save();
      ctx.translate(body.position.x, body.position.y);
      ctx.rotate(body.angle);
      ctx.fillStyle = down ? "#9a9a9a" : "#f7f5ee";
      ctx.fillRect(-PIN_W / 2, -PIN_H / 2, PIN_W, PIN_H);
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#333";
      ctx.strokeRect(-PIN_W / 2, -PIN_H / 2, PIN_W, PIN_H);
      ctx.fillStyle = "#222";
      ctx.font = "bold 20px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(n), 0, 0);
      ctx.restore();
    };

    const draw = () => {
      ctx.fillStyle = "#e8dcc0";
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // レーン
      ctx.fillStyle = "#8db68b";
      ctx.fillRect(0, CANVAS_H - 15, CANVAS_W, 15);

      // ピン
      engine.getPinBodies().forEach((body, n) => {
        drawPin(body, n);
      });

      // ボール
      const ball = engine.getBallBody();
      ctx.beginPath();
      ctx.arc(ball.position.x, ball.position.y, BALL_R, 0, Math.PI * 2);
      ctx.fillStyle = "#d28a00";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#333";
      ctx.stroke();

      // ドラッグ中の投擲方向ガイド
      if (drag.active && !throwing) {
        ctx.beginPath();
        ctx.moveTo(drag.start.x, drag.start.y);
        ctx.lineTo(drag.cur.x, drag.cur.y);
        ctx.strokeStyle = "rgba(210, 138, 0, 0.7)";
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    };

    const loop = (time: number) => {
      const dt = Math.min(time - lastTime, 50);
      lastTime = time;
      engine.step(dt);
      draw();

      if (!reported && engine.isBallStopped()) {
        reported = true;
        cbRef.current?.(engine.getFallenPins());
        needsReset = true;
        throwing = false;
      }

      animId = requestAnimationFrame(loop);
    };
    animId = requestAnimationFrame(loop);

    const onPointerDown = (e: PointerEvent) => {
      if (!enabledRef.current || throwing) return;
      if (needsReset) {
        engine.resetPins();
        needsReset = false;
      }
      drag.start = getPos(e);
      drag.cur = drag.start;
      drag.active = true;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!drag.active) return;
      drag.cur = getPos(e);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!drag.active) return;
      drag.active = false;
      const vx = (drag.cur.x - drag.start.x) * THROW_SCALE;
      const vy = (drag.cur.y - drag.start.y) * THROW_SCALE;
      const maxSpeed = 1000;
      engine.throwBall(
        Math.max(-maxSpeed, Math.min(maxSpeed, vx)),
        Math.max(-maxSpeed, Math.min(maxSpeed, vy)),
      );
      throwing = true;
      reported = false;
    };

    const onPointerLeave = () => {
      if (drag.active) {
        drag.active = false;
      }
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointerleave", onPointerLeave);
    canvas.style.touchAction = "none";

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointerleave", onPointerLeave);
      canvas.removeEventListener("pointerdown", onPointerDown);
      engine.destroy();
    };
  }, [mode]);

  // タップ選択モード：状態変化時のみ再描画
  useEffect(() => {
    if (mode !== "tap") return;
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = CANVAS_W * dpr;
    canvas.height = CANVAS_H * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawTap(ctx);
  }, [mode, fallen]);

  const drawTap = (ctx: CanvasRenderingContext2D) => {
    ctx.fillStyle = "#e8dcc0";
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    for (const p of PIN_POSITIONS) {
      const down = fallen.includes(p.n);
      ctx.beginPath();
      ctx.arc(p.x, p.y, PIN_RADIUS, 0, Math.PI * 2);
      ctx.fillStyle = down ? "#9a9a9a" : "#f7f5ee";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#333";
      ctx.stroke();
      ctx.fillStyle = "#222";
      ctx.font = "bold 22px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(p.n), p.x, p.y);
    }
  };

  const handleClick = (e: MouseEvent<HTMLCanvasElement>) => {
    if (mode !== "tap") return;
    const canvas = ref.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (CANVAS_W / rect.width);
    const y = (e.clientY - rect.top) * (CANVAS_H / rect.height);
    const hit = PIN_POSITIONS.find(
      (p) => Math.hypot(p.x - x, p.y - y) <= PIN_RADIUS,
    );
    if (hit) onToggle(hit.n);
  };

  return (
    <canvas
      ref={ref}
      onClick={handleClick}
      style={{
        width: "100%",
        maxWidth: CANVAS_W,
        cursor: mode === "physics" ? "crosshair" : "pointer",
        touchAction: mode === "physics" ? "none" : "manipulation",
      }}
    />
  );
}
