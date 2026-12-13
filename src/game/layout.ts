// ピンの描画位置。描画と当たり判定の両方で使う。
export const CANVAS_W = 800;
export const CANVAS_H = 520;
export const PIN_RADIUS = 26;

const ROWS = [4, 3, 3, 2]; // 上の列から順に配置（簡易レイアウト）
const ROW_GAP = 100;
const COL_GAP = 110;
const TOP = 120;

export type PinPos = { n: number; x: number; y: number };

export function computePinPositions(): PinPos[] {
  const out: PinPos[] = [];
  let n = 1;
  ROWS.forEach((count, row) => {
    for (let i = 0; i < count; i++) {
      out.push({
        n: n++,
        x: CANVAS_W / 2 + (i - (count - 1) / 2) * COL_GAP,
        y: TOP + row * ROW_GAP,
      });
    }
  });
  return out;
}

export const PIN_POSITIONS: PinPos[] = computePinPositions();
