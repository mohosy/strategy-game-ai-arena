const depthInput = document.getElementById("depth");
const sideSelect = document.getElementById("side");
const showEvalInput = document.getElementById("showEval");
const newGameBtn = document.getElementById("newGame");
const undoBtn = document.getElementById("undo");
const statusEl = document.getElementById("status");
const analysisEl = document.getElementById("analysis");

const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");

const size = 5;
let board = [];
let turn = "X";
let human = "X";
let ai = "O";
let history = [];
let gameOver = false;
let winner = null;
let lastEval = [];

function updateLabel() {
  document.getElementById("depthValue").textContent = depthInput.value;
}

function resize() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.floor(rect.width * dpr);
  canvas.height = Math.floor(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function init() {
  board = Array.from({ length: size }, () => Array.from({ length: size }, () => ""));
  turn = "X";
  history = [];
  gameOver = false;
  winner = null;
  lastEval = [];
  human = sideSelect.value;
  ai = human === "X" ? "O" : "X";
  draw();
  maybeAIMove();
}

function cloneBoard(b) {
  return b.map((row) => [...row]);
}

function availableMoves(b) {
  const out = [];
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (!b[r][c]) out.push({ r, c });
    }
  }
  return out;
}

function lineScore(line, player) {
  const opp = player === "X" ? "O" : "X";
  if (line.includes(player) && line.includes(opp)) return 0;
  const count = line.filter((x) => x === player).length;
  const oppCount = line.filter((x) => x === opp).length;
  if (count === 4) return 10000;
  if (oppCount === 4) return -10000;
  const table = [0, 1, 6, 28, 900];
  return table[count] - table[oppCount];
}

function getLines(b) {
  const lines = [];

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c <= size - 4; c += 1) {
      lines.push([b[r][c], b[r][c + 1], b[r][c + 2], b[r][c + 3]]);
    }
  }

  for (let c = 0; c < size; c += 1) {
    for (let r = 0; r <= size - 4; r += 1) {
      lines.push([b[r][c], b[r + 1][c], b[r + 2][c], b[r + 3][c]]);
    }
  }

  for (let r = 0; r <= size - 4; r += 1) {
    for (let c = 0; c <= size - 4; c += 1) {
      lines.push([b[r][c], b[r + 1][c + 1], b[r + 2][c + 2], b[r + 3][c + 3]]);
    }
  }

  for (let r = 0; r <= size - 4; r += 1) {
    for (let c = 3; c < size; c += 1) {
      lines.push([b[r][c], b[r + 1][c - 1], b[r + 2][c - 2], b[r + 3][c - 3]]);
    }
  }

  return lines;
}

function winnerFromBoard(b) {
  const lines = getLines(b);
  for (const line of lines) {
    if (line.every((x) => x === "X")) return "X";
    if (line.every((x) => x === "O")) return "O";
  }
  return null;
}

function evaluateBoard(b) {
  const win = winnerFromBoard(b);
  if (win === ai) return 50000;
  if (win === human) return -50000;

  let score = 0;
  getLines(b).forEach((line) => {
    score += lineScore(line, ai);
  });
  return score;
}

function minimax(b, depth, maximizing, alpha, beta) {
  const moves = availableMoves(b);
  const win = winnerFromBoard(b);
  if (depth === 0 || win || moves.length === 0) {
    return { score: evaluateBoard(b), move: null };
  }

  if (maximizing) {
    let best = { score: -Infinity, move: null };
    for (const move of moves) {
      const nb = cloneBoard(b);
      nb[move.r][move.c] = ai;
      const res = minimax(nb, depth - 1, false, alpha, beta);
      if (res.score > best.score) best = { score: res.score, move };
      alpha = Math.max(alpha, res.score);
      if (beta <= alpha) break;
    }
    return best;
  }

  let best = { score: Infinity, move: null };
  for (const move of moves) {
    const nb = cloneBoard(b);
    nb[move.r][move.c] = human;
    const res = minimax(nb, depth - 1, true, alpha, beta);
    if (res.score < best.score) best = { score: res.score, move };
    beta = Math.min(beta, res.score);
    if (beta <= alpha) break;
  }
  return best;
}

function applyMove(r, c, player) {
  if (board[r][c] || gameOver) return false;
  history.push(cloneBoard(board));
  board[r][c] = player;

  winner = winnerFromBoard(board);
  if (winner || availableMoves(board).length === 0) {
    gameOver = true;
  } else {
    turn = player === "X" ? "O" : "X";
  }

  draw();
  updateStatus();
  return true;
}

function aiMove() {
  if (gameOver || turn !== ai) return;

  const depth = Number(depthInput.value);
  const moves = availableMoves(board);
  const scored = moves.map((m) => {
    const nb = cloneBoard(board);
    nb[m.r][m.c] = ai;
    const res = minimax(nb, depth - 1, false, -Infinity, Infinity);
    return { move: m, score: res.score };
  }).sort((a, b) => b.score - a.score);

  lastEval = scored;
  if (scored.length) {
    const best = scored[0];
    applyMove(best.move.r, best.move.c, ai);
  }

  renderAnalysis();
}

function maybeAIMove() {
  if (!gameOver && turn === ai) {
    setTimeout(aiMove, 180);
  }
}

function updateStatus() {
  if (gameOver) {
    if (winner) {
      statusEl.innerHTML = `<strong>Game Over:</strong> ${winner} wins`;
    } else {
      const evalScore = evaluateBoard(board);
      const verdict = evalScore > 0 ? ai : evalScore < 0 ? human : "draw";
      statusEl.innerHTML = `<strong>Board Full:</strong> ${verdict === "draw" ? "draw" : `${verdict} leads on pattern score`}`;
    }
    return;
  }

  statusEl.innerHTML = `<strong>Turn:</strong> ${turn} (${turn === human ? "you" : "AI"})`;
}

function renderAnalysis() {
  if (!showEvalInput.checked) {
    analysisEl.innerHTML = "";
    return;
  }

  analysisEl.innerHTML = lastEval.slice(0, 8).map((x) =>
    `<li>(${x.move.r + 1}, ${x.move.c + 1}) score ${x.score.toFixed(0)}</li>`
  ).join("");
}

function draw() {
  resize();

  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const boardSize = Math.min(w, h) - 28;
  const cell = boardSize / size;
  const ox = (w - boardSize) / 2;
  const oy = (h - boardSize) / 2;

  ctx.fillStyle = "#08121b";
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = "#27405a";
  ctx.lineWidth = 2;
  for (let i = 0; i <= size; i += 1) {
    const x = ox + i * cell;
    const y = oy + i * cell;
    ctx.beginPath();
    ctx.moveTo(x, oy);
    ctx.lineTo(x, oy + boardSize);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(ox, y);
    ctx.lineTo(ox + boardSize, y);
    ctx.stroke();
  }

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const token = board[r][c];
      if (!token) continue;
      const cx = ox + c * cell + cell / 2;
      const cy = oy + r * cell + cell / 2;

      if (token === "X") {
        ctx.strokeStyle = "#7feebf";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(cx - cell * 0.24, cy - cell * 0.24);
        ctx.lineTo(cx + cell * 0.24, cy + cell * 0.24);
        ctx.moveTo(cx + cell * 0.24, cy - cell * 0.24);
        ctx.lineTo(cx - cell * 0.24, cy + cell * 0.24);
        ctx.stroke();
      } else {
        ctx.strokeStyle = "#7cc8ff";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, cell * 0.25, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
}

canvas.addEventListener("click", (event) => {
  if (gameOver || turn !== human) return;

  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;

  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const boardSize = Math.min(w, h) - 28;
  const cell = boardSize / size;
  const ox = (w - boardSize) / 2;
  const oy = (h - boardSize) / 2;

  const c = Math.floor((x - ox) / cell);
  const r = Math.floor((y - oy) / cell);

  if (r < 0 || c < 0 || r >= size || c >= size) return;

  if (applyMove(r, c, human)) {
    maybeAIMove();
  }
});

newGameBtn.addEventListener("click", init);
undoBtn.addEventListener("click", () => {
  if (!history.length) return;
  board = history.pop();
  gameOver = false;
  winner = null;
  turn = turn === "X" ? "O" : "X";
  draw();
  updateStatus();
  maybeAIMove();
});

depthInput.addEventListener("input", updateLabel);
sideSelect.addEventListener("change", init);
showEvalInput.addEventListener("change", renderAnalysis);
window.addEventListener("resize", draw);

updateLabel();
init();
