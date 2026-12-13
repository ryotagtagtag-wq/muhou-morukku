import { useState } from "react";
import { GameCanvas } from "./components/GameCanvas";
import {
  applyThrow,
  createPlayer,
  isWinner,
  scoreForFallen,
  type Player,
} from "./game/scoring";

const initialPlayers = (): Player[] => [
  createPlayer("1", "プレイヤー1"),
  createPlayer("2", "プレイヤー2"),
];

export default function App() {
  const [players, setPlayers] = useState<Player[]>(initialPlayers);
  const [turn, setTurn] = useState(0);
  const [fallen, setFallen] = useState<number[]>([]);

  const winner = players.find(isWinner);
  const current = players[turn];
  const preview = scoreForFallen(fallen);

  const toggle = (n: number) => {
    if (winner) return;
    setFallen((prev) =>
      prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n],
    );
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
    <main style={{ fontFamily: "sans-serif", maxWidth: 840, margin: "0 auto", padding: 16 }}>
      <h1>無法地帯のモルック（MVP）</h1>

      <section style={{ display: "flex", gap: 12, marginBottom: 12 }}>
        {players.map((p, i) => (
          <div
            key={p.id}
            style={{
              flex: 1,
              padding: 8,
              border: "2px solid",
              borderColor: i === turn && !winner ? "#d28a00" : "#ccc",
              borderRadius: 8,
            }}
          >
            <strong>{p.name}</strong>
            <div>得点: {p.score} / 50</div>
            <div>連続ミス: {p.misses}</div>
          </div>
        ))}
      </section>

      <GameCanvas fallen={fallen} onToggle={toggle} />

      <p>
        倒れたピンをタップして選択してください。 この投擲: <strong>{preview}点</strong>
      </p>

      {winner ? (
        <p style={{ fontSize: 20 }}>🎉 {winner.name} の勝利です！</p>
      ) : (
        <p>現在の手番: {current.name}</p>
      )}

      <div style={{ display: "flex", gap: 8 }}>
        <button onClick={confirmThrow} disabled={!!winner}>
          投擲を確定
        </button>
        <button onClick={() => setFallen([])} disabled={!!winner || fallen.length === 0}>
          選択を解除
        </button>
        <button onClick={reset}>新しい試合</button>
      </div>
    </main>
  );
}
