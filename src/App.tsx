import { useState } from "react";
import { GameCanvas } from "./components/GameCanvas";
import "./App.css";
import {
  applyThrow,
  createPlayer,
  isWinner,
  scoreForFallen,
  type Player,
} from "./game/scoring";

type Mode = "physics" | "tap";

const initialPlayers = (): Player[] => [
  createPlayer("1", "プレイヤー1"),
  createPlayer("2", "プレイヤー2"),
];

export default function App() {
  const [players, setPlayers] = useState<Player[]>(initialPlayers);
  const [turn, setTurn] = useState(0);
  const [fallen, setFallen] = useState<number[]>([]);
  const [mode, setMode] = useState<Mode>("physics");

  const winner = players.find(isWinner);
  const current = players[turn];
  const preview = scoreForFallen(fallen);

  const toggle = (n: number) => {
    if (winner) return;
    setFallen((prev) =>
      prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n],
    );
  };

  const handleThrowComplete = (thrownFallen: number[]) => {
    if (winner) return;
    setPlayers((ps) =>
      ps.map((p, i) => (i === turn ? applyThrow(p, thrownFallen) : p)),
    );
    setFallen([]);
    setTurn((t) => (t + 1) % players.length);
  };

  const confirmThrow = () => {
    if (winner) return;
    setPlayers((ps) =>
      ps.map((p, i) => (i === turn ? applyThrow(p, fallen) : p)),
    );
    setFallen([]);
    setTurn((t) => (t + 1) % players.length);
  };

  const reset = () => {
    setPlayers(initialPlayers());
    setTurn(0);
    setFallen([]);
  };

  return (
    <main>
      <h1>無法地帯のモルック（MVP）</h1>

      <div className="mode-bar">
        <label>モード：</label>
        <select
          value={mode}
          onChange={(e) => setMode((e.target.value as Mode))}
        >
          <option value="physics">物理（Matter.js）</option>
          <option value="tap">タップ選択</option>
        </select>
      </div>

      <div className="players">
        {players.map((p, i) => (
          <div
            key={p.id}
            className={`player-card ${
              i === turn && !winner ? "active" : "inactive"
            }`}
          >
            <strong>{p.name}</strong>
            <div className="score">得点: {p.score} / 50</div>
            <div className="misses">連続ミス: {p.misses}</div>
          </div>
        ))}
      </div>

      <div className="canvas-wrap">
        <GameCanvas
          mode={mode}
          fallen={fallen}
          onToggle={toggle}
          onThrowComplete={handleThrowComplete}
        />
      </div>

      <p className="throw-info">
        {mode === "physics"
          ? "ボールをドラッグして投擲してください。ボール停止時に倒れピンを自動確定します。"
          : "倒れたピンをタップして選択してください。"}
        この投擲: <strong>{preview}点</strong>
      </p>

      {winner ? (
        <p className="winner">🎉 {winner.name} の勝利です！</p>
      ) : (
        <p className="turn">現在の手番: {current.name}</p>
      )}

      <div className="actions">
        {mode === "tap" ? (
          <>
            <button onClick={confirmThrow} disabled={!!winner}>
              投擲を確定
            </button>
            <button
              onClick={() => setFallen([])}
              disabled={!!winner || fallen.length === 0}
            >
              選択を解除
            </button>
          </>
        ) : (
          <p className="physics-note">
            物理判定により、ボール停止時に投擲が自動確定されます。
          </p>
        )}
        <button onClick={reset}>新しい試合</button>
      </div>
    </main>
  );
}
