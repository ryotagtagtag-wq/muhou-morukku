import { useEffect, useRef } from "react";
import type { MouseEvent } from "react";
import {
  CANVAS_H,
  CANVAS_W,
  PIN_POSITIONS,
  PIN_RADIUS,
} from "../game/layout";

type Props = {
  fallen: number[];
  onToggle: (n: number) => void;
};

export function GameCanvas({ fallen, onToggle }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  // 描画は状態が変わったときだけ行う（毎フレーム再レンダリングはしない）
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = CANVAS_W * dpr;
    canvas.height = CANVAS_H * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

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
  }, [fallen]);

  const handleClick = (e: MouseEvent<HTMLCanvasElement>) => {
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
      style={{ width: "100%", maxWidth: CANVAS_W, cursor: "pointer", touchAction: "manipulation" }}
    />
  );
}
