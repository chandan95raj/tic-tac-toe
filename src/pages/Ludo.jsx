import { useState, useCallback, useEffect, useRef } from "react";

// ─── CONSTANTS ────────────────────────────────────────────────────────────────

const COLORS = ["red", "blue", "green", "yellow"];
const COLOR_STYLES = {
  red:    { main: "#ff4757", light: "#ff6b81", bg: "#2d1117", text: "#ff4757", glow: "rgba(255,71,87,0.5)" },
  blue:   { main: "#1e90ff", light: "#54a0ff", bg: "#111d2d", text: "#1e90ff", glow: "rgba(30,144,255,0.5)" },
  green:  { main: "#2ed573", light: "#7bed9f", bg: "#112d1d", text: "#2ed573", glow: "rgba(46,213,115,0.5)" },
  yellow: { main: "#ffa502", light: "#ffcc66", bg: "#2d2011", text: "#ffa502", glow: "rgba(255,165,2,0.5)" },
};

// Board is 15x15 grid. Each cell is identified by [row, col].
// Safe cells (star positions) on the path
const SAFE_CELLS = new Set([
  "1-6","2-8","6-1","8-2","6-13","8-12","13-6","12-8",
  "6-2","2-6","8-13","13-8",
]);

// Main path for each color: array of [row,col] visited in order (52 steps)
// Starting from each color's entry point, going clockwise
function buildPath() {
  // Standard Ludo path (15x15 board, 0-indexed)
  // Common path cells in order (clockwise starting from red's entry at row=6,col=1)
  const common = [
    [6,1],[6,2],[6,3],[6,4],[6,5],
    [5,6],[4,6],[3,6],[2,6],[1,6],[0,6],
    [0,7],
    [0,8],[1,8],[2,8],[3,8],[4,8],[5,8],
    [6,9],[6,10],[6,11],[6,12],[6,13],[6,14],
    [7,14],
    [8,14],[8,13],[8,12],[8,11],[8,10],[8,9],
    [9,8],[10,8],[11,8],[12,8],[13,8],[14,8],
    [14,7],
    [14,6],[13,6],[12,6],[11,6],[10,6],[9,6],
    [8,5],[8,4],[8,3],[8,2],[8,1],[8,0],
    [7,0],
    [6,0] // wraps back
  ];

  // Color entry points into common path (index in common array)
  // Red starts at index 0 (6,1), Blue at 13 (0,8)→ actually index where blue enters
  // Each color's path = slice of common starting at their entry
  const entries = { red: 0, blue: 13, green: 26, yellow: 39 };

  // Home column paths (the colored lane leading to center)
  const homePaths = {
    red:    [[7,1],[7,2],[7,3],[7,4],[7,5],[7,6]],
    blue:   [[1,7],[2,7],[3,7],[4,7],[5,7],[6,7]],
    green:  [[7,13],[7,12],[7,11],[7,10],[7,9],[7,8]],
    yellow: [[13,7],[12,7],[11,7],[10,7],[9,7],[8,7]],
  };

  const paths = {};
  COLORS.forEach(color => {
    const start = entries[color];
    const main = [];
    for (let i = 0; i < 51; i++) {
      main.push(common[(start + i) % common.length]);
    }
    paths[color] = [...main, ...homePaths[color]];
  });

  return paths;
}

const PATHS = buildPath();

// Starting yard positions for each piece (4 pieces per color)
const YARDS = {
  red:    [[1,1],[1,4],[4,1],[4,4]],
  blue:   [[1,10],[1,13],[4,10],[4,13]],
  green:  [[10,10],[10,13],[13,10],[13,13]],
  yellow: [[10,1],[10,4],[13,1],[13,4]],
};

// ─── GAME LOGIC ───────────────────────────────────────────────────────────────

function initPieces() {
  const pieces = {};
  COLORS.forEach(color => {
    pieces[color] = YARDS[color].map((yard, i) => ({
      id: `${color}-${i}`,
      color,
      index: i,
      pos: -1, // -1 = in yard, 0-56 = on path, 57 = home
      yard,
    }));
  });
  return pieces;
}

function canMove(piece, diceVal) {
  if (piece.pos === 57) return false; // already home
  if (piece.pos === -1) return diceVal === 6; // needs 6 to exit yard
  const newPos = piece.pos + diceVal;
  if (newPos > 57) return false; // overshoot (needs exact for home stretch)
  return true;
}

function getCell(piece) {
  if (piece.pos === -1) return piece.yard;
  if (piece.pos >= 57) return null;
  return PATHS[piece.color][piece.pos];
}

// ─── BOARD RENDERER ───────────────────────────────────────────────────────────

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Fredoka+One&family=Nunito:wght@400;600;700;800&display=swap');

*,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
:root{
  --bg:#0d0d16;
  --surface:#16161f;
  --border:#252535;
  --text:#f0f0ff;
  --dim:#5a5a80;
  --r:#ff4757;--r-l:#ff6b81;--r-bg:rgba(255,71,87,0.12);
  --b:#1e90ff;--b-l:#54a0ff;--b-bg:rgba(30,144,255,0.12);
  --g:#2ed573;--g-l:#7bed9f;--g-bg:rgba(46,213,115,0.12);
  --y:#ffa502;--y-l:#ffcc66;--y-bg:rgba(255,165,2,0.12);
  --board-size:min(90vw,520px);
  --cell:calc(var(--board-size)/15);
}
body{background:var(--bg);font-family:'Nunito',sans-serif;color:var(--text);}

.ludo-app{
  min-height:100vh;
  display:flex;flex-direction:column;align-items:center;justify-content:flex-start;
  padding:16px 8px 32px;
  background:
    radial-gradient(ellipse at 15% 15%, rgba(255,71,87,0.07) 0%,transparent 50%),
    radial-gradient(ellipse at 85% 15%, rgba(30,144,255,0.07) 0%,transparent 50%),
    radial-gradient(ellipse at 85% 85%, rgba(46,213,115,0.07) 0%,transparent 50%),
    radial-gradient(ellipse at 15% 85%, rgba(255,165,2,0.07) 0%,transparent 50%),
    var(--bg);
}

.ludo-header{
  text-align:center;margin-bottom:16px;
}
.ludo-title{
  font-family:'Fredoka One',cursive;
  font-size:clamp(32px,7vw,52px);
  background:linear-gradient(135deg,var(--r),var(--b),var(--g),var(--y));
  -webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;
  letter-spacing:2px;line-height:1;
  filter:drop-shadow(0 2px 12px rgba(255,71,87,0.3));
}
.ludo-tagline{
  font-size:11px;letter-spacing:3px;color:var(--dim);text-transform:uppercase;margin-top:4px;
  font-weight:700;
}

.ludo-layout{
  display:flex;flex-direction:column;align-items:center;gap:16px;width:100%;max-width:600px;
}

/* ── BOARD ── */
.ludo-board-wrap{
  position:relative;
  width:var(--board-size);height:var(--board-size);
  border-radius:12px;
  box-shadow:0 0 0 3px var(--border),0 24px 80px rgba(0,0,0,0.7),0 0 60px rgba(255,71,87,0.05);
  overflow:hidden;
  flex-shrink:0;
}
.ludo-board-svg{
  position:absolute;inset:0;width:100%;height:100%;
}
.ludo-pieces-layer{
  position:absolute;inset:0;pointer-events:none;
}
.piece-wrap{
  position:absolute;
  transition:left 0.35s cubic-bezier(.34,1.56,.64,1),top 0.35s cubic-bezier(.34,1.56,.64,1);
  pointer-events:all;
  cursor:pointer;
  z-index:10;
}
.piece-wrap.movable{
  z-index:20;
  animation:pieceGlow 0.8s infinite alternate;
}
.piece-svg{
  width:100%;height:100%;
  filter:drop-shadow(0 2px 4px rgba(0,0,0,0.5));
  transition:transform 0.15s;
}
.piece-wrap.movable .piece-svg{transform:scale(1.15);}
.piece-wrap:not(.movable):hover{cursor:default;}

@keyframes pieceGlow{
  from{filter:drop-shadow(0 0 4px currentColor);}
  to{filter:drop-shadow(0 0 12px currentColor) drop-shadow(0 0 20px currentColor);}
}

/* ── PANEL ── */
.ludo-panel{
  width:100%;max-width:var(--board-size);
  display:flex;flex-direction:column;gap:12px;
}

.ludo-players{
  display:grid;grid-template-columns:1fr 1fr;gap:8px;
}
.player-card{
  background:var(--surface);
  border:2px solid var(--border);
  border-radius:14px;
  padding:10px 14px;
  transition:all 0.25s ease;
  position:relative;overflow:hidden;
}
.player-card.active-player{
  box-shadow:0 0 0 1px currentColor,0 4px 20px rgba(0,0,0,0.4);
}
.player-card::before{
  content:'';position:absolute;left:0;top:0;bottom:0;width:3px;
  background:currentColor;border-radius:3px 0 0 3px;
}
.player-top{display:flex;align-items:center;gap:8px;margin-bottom:4px;}
.player-dot{
  width:14px;height:14px;border-radius:50%;
  flex-shrink:0;
  box-shadow:0 0 8px currentColor;
}
.player-name{font-weight:800;font-size:14px;line-height:1;}
.player-tag{font-size:10px;color:var(--dim);letter-spacing:1px;text-transform:uppercase;}
.player-pieces-row{display:flex;gap:4px;flex-wrap:wrap;}
.mini-piece{
  width:12px;height:12px;border-radius:50%;
  border:1.5px solid rgba(255,255,255,0.2);
}
.mini-piece.in-yard{opacity:0.3;}
.mini-piece.on-board{opacity:0.7;}
.mini-piece.at-home{opacity:1;box-shadow:0 0 6px currentColor;}
.active-badge{
  position:absolute;top:8px;right:10px;
  font-size:9px;letter-spacing:1px;text-transform:uppercase;
  color:currentColor;font-weight:800;
  opacity:0.8;
}
.winner-badge{
  position:absolute;top:8px;right:10px;
  font-size:14px;
}

/* ── DICE + CONTROLS ── */
.ludo-controls{
  display:flex;align-items:center;justify-content:center;gap:16px;
  background:var(--surface);
  border:1px solid var(--border);
  border-radius:16px;
  padding:16px 20px;
}

.dice-btn{
  width:72px;height:72px;
  background:var(--surface);
  border:2px solid var(--border);
  border-radius:16px;
  cursor:pointer;
  transition:all 0.2s ease;
  display:flex;align-items:center;justify-content:center;
  font-size:36px;
  user-select:none;
  position:relative;
  overflow:hidden;
}
.dice-btn:not(:disabled):hover{
  transform:scale(1.08);
  border-color:rgba(255,255,255,0.3);
  box-shadow:0 8px 24px rgba(0,0,0,0.4);
}
.dice-btn:disabled{opacity:0.4;cursor:not-allowed;}
.dice-btn.rolling{
  animation:diceRoll 0.5s ease;
}
@keyframes diceRoll{
  0%{transform:rotate(0) scale(1);}
  25%{transform:rotate(-15deg) scale(0.9);}
  75%{transform:rotate(15deg) scale(1.1);}
  100%{transform:rotate(0) scale(1);}
}

.dice-faces{font-size:40px;line-height:1;}

.ctrl-info{
  flex:1;text-align:center;
}
.ctrl-turn{
  font-family:'Fredoka One',cursive;
  font-size:18px;line-height:1.1;
  margin-bottom:4px;
}
.ctrl-msg{
  font-size:11px;color:var(--dim);font-weight:600;
  letter-spacing:0.5px;
}
.ctrl-msg.highlight{color:var(--y);}

.new-game-btn{
  padding:10px 18px;
  background:linear-gradient(135deg,rgba(255,71,87,0.2),rgba(30,144,255,0.2));
  border:1px solid rgba(255,255,255,0.1);
  border-radius:12px;
  color:var(--text);
  font-family:'Nunito',sans-serif;
  font-weight:800;font-size:13px;
  cursor:pointer;
  transition:all 0.2s;letter-spacing:0.5px;
}
.new-game-btn:hover{
  background:linear-gradient(135deg,rgba(255,71,87,0.35),rgba(30,144,255,0.35));
  transform:scale(1.03);
}

/* ── GAME LOG ── */
.ludo-log{
  background:var(--surface);border:1px solid var(--border);
  border-radius:14px;padding:12px 14px;
  max-height:90px;overflow-y:auto;
  display:flex;flex-direction:column;gap:3px;
}
.log-entry{
  font-size:11px;color:var(--dim);
  font-weight:600;
  display:flex;align-items:center;gap:6px;
}
.log-dot{width:6px;height:6px;border-radius:50%;flex-shrink:0;}

/* ── WIN SCREEN ── */
.win-overlay{
  position:fixed;inset:0;z-index:100;
  display:flex;align-items:center;justify-content:center;
  background:rgba(0,0,0,0.8);
  backdrop-filter:blur(8px);
  animation:fadeIn 0.4s ease;
}
@keyframes fadeIn{from{opacity:0;}to{opacity:1;}}
.win-card{
  background:var(--surface);
  border:2px solid var(--border);
  border-radius:24px;
  padding:40px 48px;
  text-align:center;
  box-shadow:0 40px 80px rgba(0,0,0,0.6);
  animation:scaleIn 0.4s cubic-bezier(.34,1.56,.64,1);
}
@keyframes scaleIn{from{transform:scale(0.7);opacity:0;}to{transform:scale(1);opacity:1;}}
.win-emoji{font-size:64px;margin-bottom:12px;display:block;}
.win-title{
  font-family:'Fredoka One',cursive;
  font-size:36px;margin-bottom:8px;
}
.win-sub{color:var(--dim);font-size:14px;margin-bottom:24px;}
.win-play-btn{
  padding:14px 32px;
  border-radius:14px;
  border:none;
  font-family:'Nunito',sans-serif;
  font-weight:800;font-size:16px;
  cursor:pointer;
  transition:all 0.2s;
  background:linear-gradient(135deg,var(--r),var(--b));
  color:#fff;
  box-shadow:0 4px 20px rgba(255,71,87,0.4);
}
.win-play-btn:hover{transform:scale(1.05);box-shadow:0 8px 30px rgba(255,71,87,0.5);}

@media(max-width:480px){
  :root{--board-size:min(95vw,360px);}
  .ludo-controls{padding:12px 14px;gap:10px;}
  .dice-btn{width:58px;height:58px;font-size:28px;}
  .ctrl-turn{font-size:15px;}
}
`;

const DICE_EMOJI = ["", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
const PLAYER_NAMES = ["Red", "Blue", "Green", "Yellow"];
const COLOR_HEX = { red:"#ff4757", blue:"#1e90ff", green:"#2ed573", yellow:"#ffa502" };
const BG_HEX = { red:"#3d1020", blue:"#0d1e3d", green:"#0d2d1a", yellow:"#3d2a0d" };
const YARD_BG = { red:"#ff475720", blue:"#1e90ff20", green:"#2ed57320", yellow:"#ffa50220" };
const HOME_COLORS = { red:"#ff4757", blue:"#1e90ff", green:"#2ed573", yellow:"#ffa502" };

// Build SVG board
function BoardSVG({ pieces, movablePieces, onPieceClick, boardSize }) {
  const C = boardSize / 15;
  const r = (row, col) => ({ x: col * C, y: row * C, w: C, h: C });

  const yardConfigs = [
    { color:"red",   rows:[0,0,6,6], cols:[0,6,0,6], bgFill:BG_HEX.red,    border:COLOR_HEX.red },
    { color:"blue",  rows:[0,0,6,6], cols:[9,9+6,9,9+6], bgFill:BG_HEX.blue,  border:COLOR_HEX.blue },
    { color:"green", rows:[9,9,9+6,9+6], cols:[9,9+6,9,9+6], bgFill:BG_HEX.green, border:COLOR_HEX.green },
    { color:"yellow",rows:[9,9,9+6,9+6], cols:[0,6,0,6], bgFill:BG_HEX.yellow,border:COLOR_HEX.yellow },
  ];

  // Home triangle fills
  const homeTriangles = [
    { color:"red",    points:`${7*C},${7*C} ${0},${0} ${14*C},${0}` },
    { color:"blue",   points:`${7*C},${7*C} ${14*C},${0} ${14*C},${14*C}` },
    { color:"green",  points:`${7*C},${7*C} ${14*C},${14*C} ${0},${14*C}` },
    { color:"yellow", points:`${7*C},${7*C} ${0},${14*C} ${0},${0}` },
  ];

  // Safe star cells
  const safePositions = [
    [6,2],[2,6],[6,12],[8,2],[12,8],[8,12],[2,8],[12,6]
  ];

  // Color lane cells
  const laneCells = [
    ...[[7,1],[7,2],[7,3],[7,4],[7,5]].map(([r,c])=>({r,c,fill:"#ff475730"})),
    ...[[1,7],[2,7],[3,7],[4,7],[5,7]].map(([r,c])=>({r,c,fill:"#1e90ff30"})),
    ...[[7,9],[7,10],[7,11],[7,12],[7,13]].map(([r,c])=>({r,c,fill:"#2ed57330"})),
    ...[[9,7],[10,7],[11,7],[12,7],[13,7]].map(([r,c])=>({r,c,fill:"#ffa50230"})),
  ];

  // Paths for pieces
  const piecesOnBoard = [];
  COLORS.forEach(color => {
    pieces[color].forEach(p => {
      const cell = getCell(p);
      if (!cell) return;
      piecesOnBoard.push({ ...p, cell });
    });
  });

  // Group pieces on same cell for stacking display
  const cellMap = {};
  piecesOnBoard.forEach(p => {
    const key = `${p.cell[0]}-${p.cell[1]}`;
    if (!cellMap[key]) cellMap[key] = [];
    cellMap[key].push(p);
  });

  return (
    <svg
      viewBox={`0 0 ${boardSize} ${boardSize}`}
      xmlns="http://www.w3.org/2000/svg"
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
    >
      {/* Background */}
      <rect width={boardSize} height={boardSize} fill="#1a1a2e" />

      {/* Grid lines */}
      {Array.from({ length: 16 }, (_, i) => (
        <g key={i}>
          <line x1={i * C} y1={0} x2={i * C} y2={boardSize} stroke="#2a2a40" strokeWidth={0.5} />
          <line x1={0} y1={i * C} x2={boardSize} y2={i * C} stroke="#2a2a40" strokeWidth={0.5} />
        </g>
      ))}

      {/* Main path cells (white/light) */}
      {Array.from({ length: 15 }, (_, row) =>
        Array.from({ length: 15 }, (_, col) => {
          const isMiddle = (row === 7 && col >= 1 && col <= 13) || (col === 7 && row >= 1 && row <= 13);
          const isYard = (row < 6 && col < 6) || (row < 6 && col > 8) || (row > 8 && col < 6) || (row > 8 && col > 8);
          const isCenter = row >= 6 && row <= 8 && col >= 6 && col <= 8;
          if (!isMiddle && !isYard && !isCenter) {
            return <rect key={`${row}-${col}`} x={col*C} y={row*C} width={C} height={C} fill="rgba(255,255,255,0.04)" rx={1} />;
          }
          return null;
        })
      )}

      {/* Yard backgrounds */}
      <rect x={0} y={0} width={6*C} height={6*C} fill={BG_HEX.red} rx={8} />
      <rect x={9*C} y={0} width={6*C} height={6*C} fill={BG_HEX.blue} rx={8} />
      <rect x={9*C} y={9*C} width={6*C} height={6*C} fill={BG_HEX.green} rx={8} />
      <rect x={0} y={9*C} width={6*C} height={6*C} fill={BG_HEX.yellow} rx={8} />

      {/* Yard labels */}
      {[
        {x:3*C,y:3*C,color:"#ff4757",label:"R"},
        {x:12*C,y:3*C,color:"#1e90ff",label:"B"},
        {x:12*C,y:12*C,color:"#2ed573",label:"G"},
        {x:3*C,y:12*C,color:"#ffa502",label:"Y"},
      ].map(({x,y,color,label}) => (
        <text key={label} x={x} y={y+6} textAnchor="middle" fill={color} fontSize={C*0.9} fontFamily="Fredoka One,cursive" opacity={0.15}>{label}</text>
      ))}

      {/* Yard inner circles */}
      {[
        {cx:3*C,cy:3*C,color:COLOR_HEX.red},
        {cx:12*C,cy:3*C,color:COLOR_HEX.blue},
        {cx:12*C,cy:12*C,color:COLOR_HEX.green},
        {cx:3*C,cy:12*C,color:COLOR_HEX.yellow},
      ].map(({cx,cy,color},i) => (
        <circle key={i} cx={cx} cy={cy} r={C*2.1} fill="none" stroke={color} strokeWidth={2} opacity={0.2} />
      ))}

      {/* Colored lane cells */}
      {laneCells.map(({r,c,fill},i) => (
        <rect key={`lane-${i}`} x={c*C+1} y={r*C+1} width={C-2} height={C-2} fill={fill} rx={3} />
      ))}

      {/* Home triangles */}
      {homeTriangles.map(({color,points}) => (
        <polygon key={color} points={points} fill={COLOR_HEX[color]} opacity={0.18} />
      ))}

      {/* Center star */}
      <polygon
        points={`${7*C},${6.2*C} ${7.4*C},${7*C} ${8*C},${7*C} ${7.5*C},${7.5*C} ${7.7*C},${8.2*C} ${7*C},${7.8*C} ${6.3*C},${8.2*C} ${6.5*C},${7.5*C} ${6*C},${7*C} ${6.6*C},${7*C}`}
        fill="rgba(255,255,255,0.15)"
        stroke="rgba(255,255,255,0.08)"
        strokeWidth={1}
      />

      {/* Safe cell stars */}
      {safePositions.map(([row,col],i) => (
        <text key={i} x={(col+0.5)*C} y={(row+0.65)*C} textAnchor="middle" fontSize={C*0.55} fill="rgba(255,255,255,0.5)">★</text>
      ))}

      {/* Starting arrows */}
      {[
        {x:1.5*C, y:6.5*C, rotate:0, color:COLOR_HEX.red},
        {x:7.5*C, y:1.5*C, rotate:90, color:COLOR_HEX.blue},
        {x:13.5*C, y:7.5*C, rotate:180, color:COLOR_HEX.green},
        {x:7.5*C, y:13.5*C, rotate:270, color:COLOR_HEX.yellow},
      ].map(({x,y,rotate,color},i) => (
        <text key={i} x={x} y={y+4} textAnchor="middle" fontSize={C*0.5} fill={color} transform={`rotate(${rotate},${x},${y})`} opacity={0.7}>▲</text>
      ))}

      {/* Path highlight cells */}
      {(() => {
        const cells = [];
        COLORS.forEach(color => {
          const p = PATHS[color];
          // First cell (entry) gets a colored marker
          if (p[0]) {
            const [row,col] = p[0];
            cells.push(
              <rect key={`entry-${color}`} x={col*C+2} y={row*C+2} width={C-4} height={C-4}
                fill={COLOR_HEX[color]} opacity={0.2} rx={4} />
            );
          }
        });
        return cells;
      })()}

      {/* Pieces */}
      {Object.entries(cellMap).map(([key, ps]) =>
        ps.map((p, stackIdx) => {
          const [row, col] = p.cell;
          const total = ps.length;
          const offsets = total === 1 ? [[0,0]] :
            total === 2 ? [[-0.18,0],[0.18,0]] :
            total === 3 ? [[-0.2,-0.15],[0.2,-0.15],[0,0.2]] :
            [[-0.18,-0.18],[0.18,-0.18],[-0.18,0.18],[0.18,0.18]];
          const [ox, oy] = offsets[stackIdx] || [0, 0];
          const cx = (col + 0.5 + ox) * C;
          const cy = (row + 0.5 + oy) * C;
          const isMovable = movablePieces.has(p.id);
          const pr = C * 0.32;
          return (
            <g
              key={p.id}
              onClick={() => isMovable && onPieceClick(p.id)}
              style={{ cursor: isMovable ? "pointer" : "default" }}
            >
              {isMovable && (
                <circle cx={cx} cy={cy} r={pr + 4} fill={COLOR_HEX[p.color]} opacity={0.25}>
                  <animate attributeName="r" values={`${pr+2};${pr+7};${pr+2}`} dur="1s" repeatCount="indefinite" />
                  <animate attributeName="opacity" values="0.3;0.1;0.3" dur="1s" repeatCount="indefinite" />
                </circle>
              )}
              {/* Shadow */}
              <circle cx={cx+1} cy={cy+2} r={pr} fill="rgba(0,0,0,0.4)" />
              {/* Body */}
              <circle cx={cx} cy={cy} r={pr} fill={COLOR_HEX[p.color]} stroke="rgba(255,255,255,0.4)" strokeWidth={1.5} />
              {/* Shine */}
              <circle cx={cx - pr*0.3} cy={cy - pr*0.3} r={pr*0.3} fill="rgba(255,255,255,0.35)" />
              {/* Index */}
              <text x={cx} y={cy+3.5} textAnchor="middle" fontSize={C*0.28} fill="rgba(0,0,0,0.7)" fontWeight="bold" fontFamily="Nunito,sans-serif">
                {p.index + 1}
              </text>
            </g>
          );
        })
      )}

      {/* Yard pieces */}
      {COLORS.map(color =>
        pieces[color].filter(p => p.pos === -1).map((p, i) => {
          const [row, col] = p.yard;
          const cx = (col + 0.5) * C;
          const cy = (row + 0.5) * C;
          const isMovable = movablePieces.has(p.id);
          const pr = C * 0.32;
          return (
            <g key={p.id} onClick={() => isMovable && onPieceClick(p.id)} style={{ cursor: isMovable ? "pointer" : "default" }}>
              {isMovable && (
                <circle cx={cx} cy={cy} r={pr+5} fill={COLOR_HEX[color]} opacity={0.2}>
                  <animate attributeName="r" values={`${pr+3};${pr+8};${pr+3}`} dur="1s" repeatCount="indefinite" />
                  <animate attributeName="opacity" values="0.3;0.1;0.3" dur="1s" repeatCount="indefinite" />
                </circle>
              )}
              <circle cx={cx+1} cy={cy+2} r={pr} fill="rgba(0,0,0,0.4)" />
              <circle cx={cx} cy={cy} r={pr} fill={COLOR_HEX[color]} stroke="rgba(255,255,255,0.4)" strokeWidth={1.5} />
              <circle cx={cx - pr*0.3} cy={cy - pr*0.3} r={pr*0.3} fill="rgba(255,255,255,0.35)" />
              <text x={cx} y={cy+3.5} textAnchor="middle" fontSize={C*0.28} fill="rgba(0,0,0,0.7)" fontWeight="bold" fontFamily="Nunito,sans-serif">
                {p.index + 1}
              </text>
            </g>
          );
        })
      )}
    </svg>
  );
}

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────

export default function Ludo() {
  const [pieces, setPieces] = useState(initPieces);
  const [currentColor, setCurrentColor] = useState("red");
  const [dice, setDice] = useState(null);
  const [rolling, setRolling] = useState(false);
  const [movablePieces, setMovablePieces] = useState(new Set());
  const [phase, setPhase] = useState("roll"); // roll | move | wait
  const [log, setLog] = useState([{ color:"red", msg:"Game started! Red goes first." }]);
  const [winners, setWinners] = useState([]); // colors that finished
  const [boardSize, setBoardSize] = useState(480);
  const boardRef = useRef(null);
  const logRef = useRef(null);

  useEffect(() => {
    const update = () => {
      const size = Math.min(Math.min(window.innerWidth * 0.92, 520), window.innerHeight * 0.6);
      setBoardSize(Math.floor(size));
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [log]);

  const addLog = useCallback((color, msg) => {
    setLog(prev => [...prev.slice(-20), { color, msg }]);
  }, []);

  const nextTurn = useCallback((skipBonus = true) => {
    setDice(null);
    setMovablePieces(new Set());
    setPhase("roll");
    if (skipBonus) {
      setCurrentColor(prev => {
        const idx = COLORS.indexOf(prev);
        let next = COLORS[(idx + 1) % 4];
        // Skip finished players
        let attempts = 0;
        while (attempts < 4) {
          // check if next has all pieces home - handled by winners
          break;
        }
        return next;
      });
    }
  }, []);

  const rollDice = useCallback(() => {
    if (rolling || phase !== "roll") return;
    setRolling(true);
    let count = 0;
    const interval = setInterval(() => {
      setDice(Math.ceil(Math.random() * 6));
      count++;
      if (count >= 8) {
        clearInterval(interval);
        const val = Math.ceil(Math.random() * 6);
        setDice(val);
        setRolling(false);

        // Find movable pieces
        setPieces(currentPieces => {
          const myPieces = currentPieces[currentColor];
          const movable = new Set();

          myPieces.forEach(p => {
            if (canMove(p, val)) movable.add(p.id);
          });

          if (movable.size === 0) {
            addLog(currentColor, `${PLAYER_NAMES[COLORS.indexOf(currentColor)]} rolled ${val} — no moves!`);
            setTimeout(() => nextTurn(), 1200);
          } else {
            addLog(currentColor, `${PLAYER_NAMES[COLORS.indexOf(currentColor)]} rolled ${val}`);
            setPhase("move");
            setMovablePieces(movable);
          }
          return currentPieces;
        });
      }
    }, 60);
  }, [rolling, phase, currentColor, addLog, nextTurn]);

  const handlePieceClick = useCallback((pieceId) => {
    if (phase !== "move" || !movablePieces.has(pieceId)) return;

    setPieces(prev => {
      const newPieces = { ...prev };
      const colorPieces = newPieces[currentColor].map(p => {
        if (p.id !== pieceId) return p;
        let newPos;
        if (p.pos === -1) {
          newPos = 0; // exit yard
          addLog(currentColor, `${PLAYER_NAMES[COLORS.indexOf(currentColor)]}'s piece ${p.index+1} entered the board!`);
        } else {
          newPos = p.pos + dice;
          if (newPos >= 57) {
            newPos = 57;
            addLog(currentColor, `🏠 ${PLAYER_NAMES[COLORS.indexOf(currentColor)]}'s piece ${p.index+1} reached HOME!`);
          } else {
            addLog(currentColor, `${PLAYER_NAMES[COLORS.indexOf(currentColor)]}'s piece ${p.index+1} moved +${dice}`);
          }
        }
        return { ...p, pos: newPos };
      });

      // Check captures
      const movedPiece = colorPieces.find(p => p.id === pieceId);
      if (movedPiece && movedPiece.pos >= 0 && movedPiece.pos < 51) {
        const myCell = PATHS[currentColor][movedPiece.pos];
        if (myCell) {
          const cellKey = `${myCell[0]}-${myCell[1]}`;
          const isSafe = SAFE_CELLS.has(cellKey);
          if (!isSafe) {
            COLORS.forEach(otherColor => {
              if (otherColor === currentColor) return;
              newPieces[otherColor] = newPieces[otherColor].map(op => {
                if (op.pos < 0 || op.pos >= 51) return op;
                const opCell = PATHS[otherColor][op.pos];
                if (opCell && opCell[0] === myCell[0] && opCell[1] === myCell[1]) {
                  addLog(currentColor, `💥 ${PLAYER_NAMES[COLORS.indexOf(currentColor)]} captured ${PLAYER_NAMES[COLORS.indexOf(otherColor)]}'s piece!`);
                  return { ...op, pos: -1 };
                }
                return op;
              });
            });
          }
        }
      }

      newPieces[currentColor] = colorPieces;

      // Check winner
      const allHome = colorPieces.every(p => p.pos === 57);
      if (allHome) {
        setWinners(prev => {
          if (!prev.includes(currentColor)) {
            addLog(currentColor, `🎉 ${PLAYER_NAMES[COLORS.indexOf(currentColor)]} WINS!`);
            return [...prev, currentColor];
          }
          return prev;
        });
      }

      return newPieces;
    });

    setMovablePieces(new Set());
    // Bonus turn on 6 or capture
    if (dice === 6) {
      addLog(currentColor, "Rolled 6 — bonus turn!");
      setTimeout(() => { setPhase("roll"); setDice(null); }, 600);
    } else {
      setTimeout(() => nextTurn(true), 400);
    }
  }, [phase, movablePieces, currentColor, dice, addLog, nextTurn]);

  const resetGame = () => {
    setPieces(initPieces());
    setCurrentColor("red");
    setDice(null);
    setRolling(false);
    setMovablePieces(new Set());
    setPhase("roll");
    setLog([{ color:"red", msg:"New game started! Red goes first." }]);
    setWinners([]);
  };

  const currentIdx = COLORS.indexOf(currentColor);
  const cStyle = COLOR_STYLES[currentColor];
  const firstWinner = winners[0];

  return (
    <>
      <style>{CSS}</style>
      <div className="ludo-app">
        <div className="ludo-header">
          <div className="ludo-title">LUDO</div>
          <div className="ludo-tagline">The Classic Board Game</div>
        </div>

        <div className="ludo-layout">
          {/* Board */}
          <div className="ludo-board-wrap" style={{ width: boardSize, height: boardSize }} ref={boardRef}>
            <BoardSVG
              pieces={pieces}
              movablePieces={movablePieces}
              onPieceClick={handlePieceClick}
              boardSize={boardSize}
            />
          </div>

          {/* Player cards */}
          <div className="ludo-players">
            {COLORS.map((color, idx) => {
              const cs = COLOR_STYLES[color];
              const myPieces = pieces[color];
              const isActive = color === currentColor && !firstWinner;
              const isWinner = winners.includes(color);
              const rank = winners.indexOf(color) + 1;
              return (
                <div
                  key={color}
                  className={`player-card ${isActive ? "active-player" : ""}`}
                  style={{ color: cs.main, borderColor: isActive ? cs.main : undefined }}
                >
                  {isActive && <div className="active-badge">YOUR TURN</div>}
                  {isWinner && <div className="winner-badge">{rank === 1 ? "🥇" : rank === 2 ? "🥈" : "🥉"}</div>}
                  <div className="player-top">
                    <div className="player-dot" style={{ background: cs.main }} />
                    <div>
                      <div className="player-name">{PLAYER_NAMES[idx]}</div>
                      <div className="player-tag">
                        {myPieces.filter(p => p.pos === 57).length}/4 home
                      </div>
                    </div>
                  </div>
                  <div className="player-pieces-row">
                    {myPieces.map(p => (
                      <div
                        key={p.id}
                        className={`mini-piece ${p.pos === -1 ? "in-yard" : p.pos === 57 ? "at-home" : "on-board"}`}
                        style={{ background: cs.main }}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Controls */}
          <div className="ludo-controls">
            <button
              className={`dice-btn ${rolling ? "rolling" : ""}`}
              onClick={rollDice}
              disabled={rolling || phase !== "roll" || !!firstWinner}
              style={{ borderColor: phase === "roll" ? cStyle.main : undefined, color: cStyle.main }}
            >
              {dice ? DICE_EMOJI[dice] : "🎲"}
            </button>

            <div className="ctrl-info">
              <div className="ctrl-turn" style={{ color: cStyle.main }}>
                {PLAYER_NAMES[currentIdx]}'s Turn
              </div>
              <div className={`ctrl-msg ${phase === "move" ? "highlight" : ""}`}>
                {rolling ? "Rolling..." :
                  phase === "roll" ? "Tap dice to roll" :
                  phase === "move" ? `Rolled ${dice} — pick a piece!` : ""}
              </div>
            </div>

            <button className="new-game-btn" onClick={resetGame}>↺ New Game</button>
          </div>

          {/* Log */}
          <div className="ludo-log" ref={logRef}>
            {log.map((entry, i) => (
              <div key={i} className="log-entry">
                <div className="log-dot" style={{ background: COLOR_HEX[entry.color] }} />
                <span>{entry.msg}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Win overlay */}
      {firstWinner && (
        <div className="win-overlay">
          <div className="win-card">
            <span className="win-emoji">🎉</span>
            <div className="win-title" style={{ color: COLOR_HEX[firstWinner] }}>
              {PLAYER_NAMES[COLORS.indexOf(firstWinner)]} Wins!
            </div>
            <div className="win-sub">All 4 pieces made it home!</div>
            {winners.length > 1 && (
              <div style={{ marginBottom: 16, fontSize: 13, color: "#7070a0" }}>
                {winners.slice(1).map((w, i) => `${["🥈","🥉","4th"][i]} ${PLAYER_NAMES[COLORS.indexOf(w)]}`).join("  ")}
              </div>
            )}
            <button className="win-play-btn" onClick={resetGame}>Play Again</button>
          </div>
        </div>
      )}
    </>
  );
}