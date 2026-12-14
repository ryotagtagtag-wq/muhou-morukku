import { useEffect, useRef, type MouseEvent } from "react";
import { CANVAS_W, CANVAS_H, PIN_RADIUS, PIN_POSITIONS } from "../game/layout";
import { PhysicsEngine, FALLEN_ANGLE_RAD } from "../game/physics";

const PIN_W = 24;
const PIN_H = 76;
const BALL_R = 15;

// ドラッグ距離(px)に乗じて初速(単位/秒)を決める倍率。実機調整の前提。
// モルックは「真上に飛ばず手前から奥へ転がす」感触を出すため、
// 上方向成分(vy)を抑えめにする。
const THROW_SCALE = 4.5;
const MAX_VY = 300; // 上方向への最大初速(単位/秒)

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
      // ピン本体（木の棒）
      ctx.fillStyle = down ? "#9a9a9a" : "#e8dcc0";
      ctx.fillRect(-PIN_W / 2, -PIN_H / 2, PIN_W, PIN_H);
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#5d4037";
      ctx.strokeRect(-PIN_W / 2, -PIN_H / 2, PIN_W, PIN_H);
      // 上部キャップ（木の端面）
      ctx.fillStyle = down ? "#7a7a7a" : "#8d6e63";
      ctx.fillRect(-PIN_W / 2 + 2, -PIN_H / 2 + 2, PIN_W - 4, 8);
      // 番号
      ctx.fillStyle = "#222";
      ctx.font = "bold 18px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(n), 0, 2);
      ctx.restore();
    };

    const draw = () => {
      // 背景（芝生・土）
      const bgGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
      bgGrad.addColorStop(0, "#a8d08d");
      bgGrad.addColorStop(1, "#8fbc6f");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // レーン（木の板）
      const laneGrad = ctx.createLinearGradient(0, CANVAS_H - 90, 0, CANVAS_H);
      laneGrad.addColorStop(0, "#c9a86b");
      laneGrad.addColorStop(1, "#b8955e");
      ctx.fillStyle = laneGrad;
      ctx.fillRect(0, CANVAS_H - 90, CANVAS_W, 90);
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#5d4037";
      ctx.strokeRect(0, CANVAS_H - 90, CANVAS_W, 90);
      // レーンの区切り線
      ctx.strokeStyle = "#8d6e63";
      ctx.setLineDash([16, 16]);
      ctx.beginPath();
      ctx.moveTo(0, CANVAS_H - 45);
      ctx.lineTo(CANVAS_W, CANVAS_H - 45);
      ctx.stroke();
      ctx.setLineDash([]);

      // ピン
      engine.getPinBodies().forEach((body, n) => {
        drawPin(body, n);
      });

      // ボール（木のボール）
      const ball = engine.getBallBody();
      ctx.beginPath();
      ctx.arc(ball.position.x, ball.position.y, BALL_R, 0, Math.PI * 2);
      const ballGrad = ctx.createRadialGradient(
        ball.position.x - 4,
        ball.position.y - 4,
        2,
        ball.position.x,
        ball.position.y,
        BALL_R,
      );
      ballGrad.addColorStop(0, "#d7ccc8");
      ballGrad.addColorStop(1, "#8d6e63");
      ctx.fillStyle = ballGrad;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#5d4037";
      ctx.stroke();

      // ドラッグ中の投擲方向ガイド
      if (drag.active && !throwing) {
        ctx.beginPath();
        ctx.moveTo(drag.start.x, drag.start.y);
        ctx.lineTo(drag.cur.x, drag.cur.y);
        ctx.strokeStyle = "rgba(210, 138, 0, 0.8)";
        ctx.lineWidth = 4;
        ctx.setLineDash([10, 10]);
        ctx.stroke();
        ctx.setLineDash([]);
        // 先端に矢印
        const dx = drag.cur.x - drag.start.x;
        const dy = drag.cur.y - drag.start.y;
        const len = Math.hypot(dx, dy);
        if (len > 0) {
          const ux = dx / len;
          const uy = dy / len;
          ctx.beginPath();
          ctx.moveTo(drag.cur.x, drag.cur.y);
          ctx.lineTo(
            drag.cur.x - ux * 14 + uy * 6,
            drag.cur.y - uy * 14 - ux * 6,
          );
          ctx.lineTo(
            drag.cur.x - ux * 14 - uy * 6,
            drag.cur.y - uy * 14 + ux * 6,
          );
          ctx.closePath();
          ctx.fillStyle = "rgba(210, 138, 0, 0.9)";
          ctx.fill();
        }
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
      let vx = (drag.cur.x - drag.start.x) * THROW_SCALE;
      let vy = (drag.cur.y - drag.start.y) * THROW_SCALE;
      // 真上に真っ直ぐ飛ばないよう上方向成分を制限し、弧を描いて降りてくるようにする
      vy = Math.max(vy, -MAX_VY);
      const maxSpeed = 900;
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
    const bgGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    bgGrad.addColorStop(0, "#a8d08d");
    bgGrad.addColorStop(1, "#8fbc6f");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    const laneGrad = ctx.createLinearGradient(0, CANVAS_H - 90, 0, CANVAS_H);
    laneGrad.addColorStop(0, "#c9a86b");
    laneGrad.addColorStop(1, "#b8955e");
    ctx.fillStyle = laneGrad;
    ctx.fillRect(0, CANVAS_H - 90, CANVAS_W, 90);
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#5d4037";
    ctx.strokeRect(0, CANVAS_H - 90, CANVAS_W, 90);

    for (const p of PIN_POSITIONS) {
      const down = fallen.includes(p.n);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fillStyle = down ? "#9a9a9a" : "#e8dcc0";
      ctx.fillRect(-PIN_W / 2, -PIN_H / 2, PIN_W, PIN_H);
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#5d4037";
      ctx.strokeRect(-PIN_W / 2, -PIN_H / 2, PIN_W, PIN_H);
      ctx.fillStyle = down ? "#7a7a7a" : "#8d6e63";
      ctx.fillRect(-PIN_W / 2 + 2, -PIN_H / 2 + 2, PIN_W - 4, 8);
      ctx.fillStyle = "#222";
      ctx.font = "bold 18px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(p.n), 0, 2);
      ctx.restore();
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
