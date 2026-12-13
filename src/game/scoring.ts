// 原典モルックのルールを表す純粋関数群。React・Canvas・物理に依存しない。

export const PIN_COUNT = 12;
export const TARGET = 50;
export const RESET_SCORE = 25;
export const MAX_MISSES = 3;

export type Player = {
  id: string;
  name: string;
  score: number;
  misses: number; // 連続ミス数
};

export function createPlayer(id: string, name: string): Player {
  return { id, name, score: 0, misses: 0 };
}

/** 倒れたピン番号から得点を求める。1本なら番号、複数なら本数。 */
export function scoreForFallen(fallen: number[]): number {
  const valid = [...new Set(fallen)].filter((n) => n >= 1 && n <= PIN_COUNT);
  if (valid.length === 0) return 0;
  if (valid.length === 1) return valid[0];
  return valid.length;
}

/** 1投分の結果を選手へ適用した新しい状態を返す。 */
export function applyThrow(player: Player, fallen: number[]): Player {
  const points = scoreForFallen(fallen);

  if (points === 0) {
    const misses = player.misses + 1;
    if (misses >= MAX_MISSES) {
      // 3回連続で倒せなければ0点に戻す
      return { ...player, score: 0, misses: 0 };
    }
    return { ...player, misses };
  }

  let score = player.score + points;
  if (score > TARGET) score = RESET_SCORE; // 超過は25点に戻す
  return { ...player, score, misses: 0 };
}

export function isWinner(player: Player): boolean {
  return player.score === TARGET;
}
