import { useState, useEffect, useCallback } from "react";

const WINNING_COMBOS = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6],
];

const MODES = { PVP: "pvp", PVC: "pvc" };
const DIFFICULTIES = { EASY: "easy", MEDIUM: "medium", HARD: "hard" };

function getBestMove(board, player) {
    const opponent = player === "X" ? "O" : "X";
    const empty = board.map((v, i) => v === null ? i : null).filter(v => v !== null);

    const checkWinner = (b, p) => WINNING_COMBOS.some(([a, c, d]) => b[a] === p && b[c] === p && b[d] === p);

    const minimax = (b, depth, isMax) => {
        if (checkWinner(b, player)) return 10 - depth;
        if (checkWinner(b, opponent)) return depth - 10;
        const emp = b.map((v, i) => v === null ? i : null).filter(v => v !== null);
        if (emp.length === 0) return 0;
        if (isMax) {
            let best = -Infinity;
            for (let i of emp) { b[i] = player; best = Math.max(best, minimax(b, depth + 1, false)); b[i] = null; }
            return best;
        } else {
            let best = Infinity;
            for (let i of emp) { b[i] = opponent; best = Math.min(best, minimax(b, depth + 1, true)); b[i] = null; }
            return best;
        }
    };

    let bestVal = -Infinity, bestMove = empty[0];
    for (let i of empty) {
        board[i] = player;
        const val = minimax(board, 0, false);
        board[i] = null;
        if (val > bestVal) { bestVal = val; bestMove = i; }
    }
    return bestMove;
}

function getComputerMove(board, difficulty) {
    const empty = board.map((v, i) => v === null ? i : null).filter(v => v !== null);
    if (empty.length === 0) return null;
    if (difficulty === DIFFICULTIES.EASY) return empty[Math.floor(Math.random() * empty.length)];
    if (difficulty === DIFFICULTIES.MEDIUM) return Math.random() < 0.5 ? empty[Math.floor(Math.random() * empty.length)] : getBestMove([...board], "O");
    return getBestMove([...board], "O");
}

function checkWinner(board) {
    for (let [a, b, c] of WINNING_COMBOS) {
        if (board[a] && board[a] === board[b] && board[a] === board[c]) return { winner: board[a], line: [a, b, c] };
    }
    if (board.every(Boolean)) return { winner: "draw", line: [] };
    return null;
}

const styles = `
  @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;700;800&family=JetBrains+Mono:wght@400;700&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    --bg: #0a0a0f;
    --surface: #111118;
    --surface2: #1a1a24;
    --border: #2a2a3a;
    --accent-x: #ff4d6d;
    --accent-o: #00d4aa;
    --accent-draw: #f4a623;
    --text: #f0f0f8;
    --text-dim: #7070a0;
    --glow-x: rgba(255,77,109,0.4);
    --glow-o: rgba(0,212,170,0.4);
    --radius: 16px;
  }

  body { background: var(--bg); font-family: 'Syne', sans-serif; color: var(--text); }

  .ttt-root {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 16px;
    background: radial-gradient(ellipse at 20% 20%, rgba(255,77,109,0.06) 0%, transparent 60%),
                radial-gradient(ellipse at 80% 80%, rgba(0,212,170,0.06) 0%, transparent 60%),
                var(--bg);
    position: relative;
    overflow: hidden;
  }

  .ttt-root::before {
    content: '';
    position: fixed;
    inset: 0;
    background-image: repeating-linear-gradient(0deg, transparent, transparent 60px, rgba(255,255,255,0.01) 60px, rgba(255,255,255,0.01) 61px),
                      repeating-linear-gradient(90deg, transparent, transparent 60px, rgba(255,255,255,0.01) 60px, rgba(255,255,255,0.01) 61px);
    pointer-events: none;
    z-index: 0;
  }

  .ttt-card {
    position: relative;
    z-index: 1;
    width: 100%;
    max-width: 480px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 24px;
    padding: 28px 24px;
    box-shadow: 0 0 0 1px rgba(255,255,255,0.03), 0 40px 80px rgba(0,0,0,0.6);
  }

  .ttt-title {
    font-size: clamp(28px, 6vw, 40px);
    font-weight: 800;
    text-align: center;
    letter-spacing: -1px;
    margin-bottom: 6px;
    background: linear-gradient(135deg, var(--accent-x), #ff8fa3, var(--accent-o));
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
  }

  .ttt-subtitle {
    text-align: center;
    font-family: 'JetBrains Mono', monospace;
    font-size: 11px;
    color: var(--text-dim);
    letter-spacing: 3px;
    text-transform: uppercase;
    margin-bottom: 24px;
  }

  .ttt-tabs {
    display: flex;
    background: var(--surface2);
    border-radius: 12px;
    padding: 4px;
    margin-bottom: 20px;
    gap: 4px;
  }

  .ttt-tab {
    flex: 1;
    padding: 10px;
    border: none;
    border-radius: 9px;
    background: transparent;
    color: var(--text-dim);
    font-family: 'Syne', sans-serif;
    font-weight: 700;
    font-size: 13px;
    cursor: pointer;
    transition: all 0.25s ease;
    letter-spacing: 0.5px;
  }

  .ttt-tab.active {
    background: var(--border);
    color: var(--text);
    box-shadow: 0 2px 8px rgba(0,0,0,0.4);
  }

  .ttt-difficulty {
    display: flex;
    gap: 6px;
    margin-bottom: 20px;
  }

  .ttt-diff-btn {
    flex: 1;
    padding: 8px 6px;
    border: 1px solid var(--border);
    border-radius: 10px;
    background: transparent;
    color: var(--text-dim);
    font-family: 'JetBrains Mono', monospace;
    font-size: 11px;
    cursor: pointer;
    transition: all 0.2s ease;
    text-transform: uppercase;
    letter-spacing: 1px;
  }

  .ttt-diff-btn.active-easy { border-color: var(--accent-o); color: var(--accent-o); background: rgba(0,212,170,0.08); }
  .ttt-diff-btn.active-medium { border-color: var(--accent-draw); color: var(--accent-draw); background: rgba(244,166,35,0.08); }
  .ttt-diff-btn.active-hard { border-color: var(--accent-x); color: var(--accent-x); background: rgba(255,77,109,0.08); }

  .ttt-names {
    display: flex;
    gap: 10px;
    margin-bottom: 20px;
  }

  .ttt-name-input {
    flex: 1;
    padding: 10px 14px;
    background: var(--surface2);
    border: 1px solid var(--border);
    border-radius: 10px;
    color: var(--text);
    font-family: 'Syne', sans-serif;
    font-size: 13px;
    outline: none;
    transition: border-color 0.2s;
  }

  .ttt-name-input:focus { border-color: var(--accent-o); }
  .ttt-name-input.x-input:focus { border-color: var(--accent-x); }

  .ttt-scoreboard {
    display: flex;
    gap: 8px;
    margin-bottom: 20px;
    align-items: center;
  }

  .ttt-score-card {
    flex: 1;
    background: var(--surface2);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 12px 10px;
    text-align: center;
    transition: all 0.3s ease;
    position: relative;
    overflow: hidden;
  }

  .ttt-score-card.active-turn::after {
    content: '';
    position: absolute;
    bottom: 0; left: 0; right: 0;
    height: 2px;
  }

  .ttt-score-card.x-card.active-turn::after { background: var(--accent-x); box-shadow: 0 0 8px var(--accent-x); }
  .ttt-score-card.o-card.active-turn::after { background: var(--accent-o); box-shadow: 0 0 8px var(--accent-o); }

  .ttt-score-label {
    font-family: 'JetBrains Mono', monospace;
    font-size: 10px;
    letter-spacing: 2px;
    text-transform: uppercase;
    margin-bottom: 4px;
  }

  .x-card .ttt-score-label { color: var(--accent-x); }
  .o-card .ttt-score-label { color: var(--accent-o); }
  .draw-card .ttt-score-label { color: var(--accent-draw); }

  .ttt-score-val {
    font-size: 28px;
    font-weight: 800;
    line-height: 1;
  }

  .x-card .ttt-score-val { color: var(--accent-x); }
  .o-card .ttt-score-val { color: var(--accent-o); }
  .draw-card .ttt-score-val { color: var(--accent-draw); }

  .ttt-score-name {
    font-size: 11px;
    color: var(--text-dim);
    margin-top: 2px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .ttt-draw-mid {
    flex: 0 0 64px;
    text-align: center;
  }

  .ttt-status {
    text-align: center;
    margin-bottom: 20px;
    min-height: 36px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .ttt-status-pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 8px 18px;
    border-radius: 100px;
    font-family: 'JetBrains Mono', monospace;
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 0.5px;
    background: var(--surface2);
    border: 1px solid var(--border);
    transition: all 0.3s ease;
  }

  .ttt-status-pill.x-turn { border-color: var(--accent-x); color: var(--accent-x); background: rgba(255,77,109,0.08); }
  .ttt-status-pill.o-turn { border-color: var(--accent-o); color: var(--accent-o); background: rgba(0,212,170,0.08); }
  .ttt-status-pill.x-win { border-color: var(--accent-x); color: var(--accent-x); background: rgba(255,77,109,0.12); }
  .ttt-status-pill.o-win { border-color: var(--accent-o); color: var(--accent-o); background: rgba(0,212,170,0.12); }
  .ttt-status-pill.draw { border-color: var(--accent-draw); color: var(--accent-draw); background: rgba(244,166,35,0.12); }

  .ttt-dot {
    width: 8px; height: 8px;
    border-radius: 50%;
    animation: pulse 1.2s infinite;
  }

  .x-turn .ttt-dot { background: var(--accent-x); }
  .o-turn .ttt-dot { background: var(--accent-o); }

  @keyframes pulse {
    0%, 100% { opacity: 1; transform: scale(1); }
    50% { opacity: 0.5; transform: scale(0.8); }
  }

  .ttt-board {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
    margin-bottom: 20px;
  }

  .ttt-cell {
    aspect-ratio: 1;
    background: var(--surface2);
    border: 1px solid var(--border);
    border-radius: 14px;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: all 0.2s ease;
    font-size: clamp(32px, 8vw, 52px);
    font-weight: 800;
    position: relative;
    overflow: hidden;
    user-select: none;
  }

  .ttt-cell:not(.filled):not(.disabled):hover {
    background: rgba(255,255,255,0.04);
    border-color: rgba(255,255,255,0.15);
    transform: scale(1.02);
  }

  .ttt-cell.filled { cursor: default; }
  .ttt-cell.disabled { cursor: not-allowed; opacity: 0.7; }

  .ttt-cell.x-cell {
    color: var(--accent-x);
    border-color: rgba(255,77,109,0.3);
    background: rgba(255,77,109,0.06);
    animation: cellPop 0.25s cubic-bezier(0.34,1.56,0.64,1);
  }

  .ttt-cell.o-cell {
    color: var(--accent-o);
    border-color: rgba(0,212,170,0.3);
    background: rgba(0,212,170,0.06);
    animation: cellPop 0.25s cubic-bezier(0.34,1.56,0.64,1);
  }

  .ttt-cell.winning {
    animation: winGlow 0.6s ease forwards;
  }

  .ttt-cell.winning.x-cell {
    background: rgba(255,77,109,0.18);
    border-color: var(--accent-x);
    box-shadow: 0 0 20px var(--glow-x), inset 0 0 20px rgba(255,77,109,0.1);
  }

  .ttt-cell.winning.o-cell {
    background: rgba(0,212,170,0.18);
    border-color: var(--accent-o);
    box-shadow: 0 0 20px var(--glow-o), inset 0 0 20px rgba(0,212,170,0.1);
  }

  @keyframes cellPop {
    0% { transform: scale(0.7); opacity: 0.5; }
    100% { transform: scale(1); opacity: 1; }
  }

  @keyframes winGlow {
    0% { transform: scale(1); }
    50% { transform: scale(1.06); }
    100% { transform: scale(1); }
  }

  .ttt-symbol {
    line-height: 1;
    font-style: normal;
  }

  .ttt-actions {
    display: flex;
    gap: 8px;
  }

  .ttt-btn {
    flex: 1;
    padding: 12px 16px;
    border: 1px solid var(--border);
    border-radius: 12px;
    background: var(--surface2);
    color: var(--text-dim);
    font-family: 'Syne', sans-serif;
    font-weight: 700;
    font-size: 13px;
    cursor: pointer;
    transition: all 0.2s ease;
    letter-spacing: 0.5px;
  }

  .ttt-btn:hover { background: rgba(255,255,255,0.05); color: var(--text); border-color: rgba(255,255,255,0.15); }

  .ttt-btn-primary {
    background: linear-gradient(135deg, rgba(255,77,109,0.2), rgba(0,212,170,0.2));
    border-color: rgba(255,255,255,0.15);
    color: var(--text);
  }

  .ttt-btn-primary:hover {
    background: linear-gradient(135deg, rgba(255,77,109,0.3), rgba(0,212,170,0.3));
    box-shadow: 0 4px 16px rgba(0,0,0,0.3);
  }

  .ttt-footer {
    margin-top: 16px;
    text-align: center;
    font-family: 'JetBrains Mono', monospace;
    font-size: 10px;
    color: var(--text-dim);
    letter-spacing: 2px;
    opacity: 0.5;
  }

  .thinking-indicator {
    display: flex;
    align-items: center;
    gap: 4px;
  }

  .thinking-dot {
    width: 5px; height: 5px;
    border-radius: 50%;
    background: var(--accent-o);
    animation: thinkBounce 1s infinite;
  }

  .thinking-dot:nth-child(2) { animation-delay: 0.15s; }
  .thinking-dot:nth-child(3) { animation-delay: 0.3s; }

  @keyframes thinkBounce {
    0%, 60%, 100% { transform: translateY(0); }
    30% { transform: translateY(-5px); }
  }

  @media (max-width: 400px) {
    .ttt-card { padding: 20px 16px; border-radius: 18px; }
    .ttt-board { gap: 7px; }
    .ttt-cell { border-radius: 10px; }
  }
`;

export default function TicTacToe() {
    const [mode, setMode] = useState(MODES.PVP);
    const [difficulty, setDifficulty] = useState(DIFFICULTIES.MEDIUM);
    const [board, setBoard] = useState(Array(9).fill(null));
    const [currentPlayer, setCurrentPlayer] = useState("X");
    const [result, setResult] = useState(null);
    const [scores, setScores] = useState({ X: 0, O: 0, draw: 0 });
    const [names, setNames] = useState({ X: "Player X", O: "Player O" });
    const [isThinking, setIsThinking] = useState(false);
    const [winLine, setWinLine] = useState([]);

    const isComputerTurn = mode === MODES.PVC && currentPlayer === "O" && !result;

    const handleMove = useCallback((idx) => {
        if (board[idx] || result || isThinking) return;
        const newBoard = [...board];
        newBoard[idx] = currentPlayer;
        const res = checkWinner(newBoard);
        setBoard(newBoard);
        if (res) {
            setResult(res);
            setWinLine(res.line);
            setScores(prev => ({
                ...prev,
                [res.winner === "draw" ? "draw" : res.winner]: prev[res.winner === "draw" ? "draw" : res.winner] + 1,
            }));
        } else {
            setCurrentPlayer(p => p === "X" ? "O" : "X");
        }
    }, [board, result, isThinking, currentPlayer]);

    useEffect(() => {
        if (!isComputerTurn) return;
        setIsThinking(true);
        const delay = difficulty === DIFFICULTIES.HARD ? 600 : difficulty === DIFFICULTIES.MEDIUM ? 400 : 250;
        const t = setTimeout(() => {
            const move = getComputerMove([...board], difficulty);
            if (move !== null) {
                const newBoard = [...board];
                newBoard[move] = "O";
                const res = checkWinner(newBoard);
                setBoard(newBoard);
                if (res) {
                    setResult(res);
                    setWinLine(res.line);
                    setScores(prev => ({
                        ...prev,
                        [res.winner === "draw" ? "draw" : res.winner]: prev[res.winner === "draw" ? "draw" : res.winner] + 1,
                    }));
                } else {
                    setCurrentPlayer("X");
                }
            }
            setIsThinking(false);
        }, delay);
        return () => clearTimeout(t);
    }, [isComputerTurn, board, difficulty]);

    const resetGame = () => {
        setBoard(Array(9).fill(null));
        setCurrentPlayer("X");
        setResult(null);
        setWinLine([]);
        setIsThinking(false);
    };

    const resetAll = () => {
        resetGame();
        setScores({ X: 0, O: 0, draw: 0 });
    };

    const handleModeChange = (m) => {
        setMode(m);
        setNames(prev => ({ ...prev, O: m === MODES.PVC ? "Computer" : "Player O" }));
        resetAll();
    };

    const statusClass = result
        ? result.winner === "draw" ? "draw" : result.winner === "X" ? "x-win" : "o-win"
        : currentPlayer === "X" ? "x-turn" : "o-turn";

    const statusText = result
        ? result.winner === "draw"
            ? "🤝 It's a Draw!"
            : `🏆 ${names[result.winner]} Wins!`
        : isThinking
            ? null
            : `${names[currentPlayer]}'s Turn`;

    return (
        <>
            <style>{styles}</style>
            <div className="ttt-root">
                <div className="ttt-card">
                    <div className="ttt-title">Tic Tac Toe</div>
                    <div className="ttt-subtitle">⚡ Classic Strategy Game</div>

                    {/* Mode Tabs */}
                    <div className="ttt-tabs">
                        <button className={`ttt-tab ${mode === MODES.PVP ? "active" : ""}`} onClick={() => handleModeChange(MODES.PVP)}>
                            👥 Player vs Player
                        </button>
                        <button className={`ttt-tab ${mode === MODES.PVC ? "active" : ""}`} onClick={() => handleModeChange(MODES.PVC)}>
                            🤖 vs Computer
                        </button>
                    </div>

                    {/* Difficulty (PVC only) */}
                    {mode === MODES.PVC && (
                        <div className="ttt-difficulty">
                            {Object.values(DIFFICULTIES).map(d => (
                                <button
                                    key={d}
                                    className={`ttt-diff-btn ${difficulty === d ? `active-${d}` : ""}`}
                                    onClick={() => { setDifficulty(d); resetAll(); }}
                                >
                                    {d === DIFFICULTIES.EASY ? "😊 Easy" : d === DIFFICULTIES.MEDIUM ? "🎯 Medium" : "🔥 Hard"}
                                </button>
                            ))}
                        </div>
                    )}

                    {/* Names (PVP only) */}
                    {mode === MODES.PVP && (
                        <div className="ttt-names">
                            <input
                                className="ttt-name-input x-input"
                                value={names.X}
                                onChange={e => setNames(p => ({ ...p, X: e.target.value || "Player X" }))}
                                placeholder="Player X name"
                                maxLength={12}
                            />
                            <input
                                className="ttt-name-input"
                                value={names.O}
                                onChange={e => setNames(p => ({ ...p, O: e.target.value || "Player O" }))}
                                placeholder="Player O name"
                                maxLength={12}
                            />
                        </div>
                    )}

                    {/* Scoreboard */}
                    <div className="ttt-scoreboard">
                        <div className={`ttt-score-card x-card ${!result && currentPlayer === "X" ? "active-turn" : ""}`}>
                            <div className="ttt-score-label">✕ &nbsp;{names.X.slice(0, 8)}</div>
                            <div className="ttt-score-val">{scores.X}</div>
                        </div>
                        <div className="ttt-draw-mid">
                            <div className="ttt-score-card draw-card" style={{ padding: "10px 6px" }}>
                                <div className="ttt-score-label">Draw</div>
                                <div className="ttt-score-val">{scores.draw}</div>
                            </div>
                        </div>
                        <div className={`ttt-score-card o-card ${!result && currentPlayer === "O" ? "active-turn" : ""}`}>
                            <div className="ttt-score-label">○ &nbsp;{names.O.slice(0, 8)}</div>
                            <div className="ttt-score-val">{scores.O}</div>
                        </div>
                    </div>

                    {/* Status */}
                    <div className="ttt-status">
                        <div className={`ttt-status-pill ${statusClass}`}>
                            {isThinking ? (
                                <>
                                    <span style={{ color: "var(--accent-o)" }}>🤖 Thinking</span>
                                    <div className="thinking-indicator">
                                        <div className="thinking-dot" />
                                        <div className="thinking-dot" />
                                        <div className="thinking-dot" />
                                    </div>
                                </>
                            ) : (
                                <>
                                    {!result && <div className="ttt-dot" />}
                                    <span>{statusText}</span>
                                </>
                            )}
                        </div>
                    </div>

                    {/* Board */}
                    <div className="ttt-board">
                        {board.map((cell, i) => (
                            <div
                                key={i}
                                className={[
                                    "ttt-cell",
                                    cell ? "filled" : "",
                                    cell === "X" ? "x-cell" : cell === "O" ? "o-cell" : "",
                                    winLine.includes(i) ? "winning" : "",
                                    (!cell && (result || isThinking)) ? "disabled" : "",
                                ].filter(Boolean).join(" ")}
                                onClick={() => handleMove(i)}
                            >
                                {cell && (
                                    <em className="ttt-symbol">{cell === "X" ? "✕" : "○"}</em>
                                )}
                            </div>
                        ))}
                    </div>

                    {/* Actions */}
                    <div className="ttt-actions">
                        <button className="ttt-btn ttt-btn-primary" onClick={resetGame}>
                            {result ? "▶ Play Again" : "↺ Restart"}
                        </button>
                        <button className="ttt-btn" onClick={resetAll} title="Reset scores">
                            🗑 Reset All
                        </button>
                    </div>

                    <div className="ttt-footer">TIC · TAC · TOE — CLASSIC EDITION</div>
                </div>
            </div>
        </>
    );
}