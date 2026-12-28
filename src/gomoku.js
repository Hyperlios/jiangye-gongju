/**
 * 五子棋：11×11 规则、棋型识别、四档 AI，以及她耍赖要用到的纯函数。
 * 棋型表是自己算的：把一个点左右各四格压成三进制编号，查一次表就知道这一手成什么形。
 * 没有禁手——禁手只有她嘴上说的那一条。
 */
import { BLACK, EMPTY, WHITE, cloneBoard, opponent } from "./othello.js";

export { BLACK, EMPTY, WHITE, cloneBoard, opponent };

export const SIZE = 11;
export const CENTER = [5, 5];
/** 天元和四个星位。 */
export const STARS = [[5, 5], [2, 2], [2, 8], [8, 2], [8, 8]];

const CELLS = SIZE * SIZE;
const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];

export const inside = (r, c) => r >= 0 && r < SIZE && c >= 0 && c < SIZE;
export const createBoard = () => Array.from({ length: SIZE }, () => Array(SIZE).fill(EMPTY));

/** 落一子，返回新棋盘。有子的地方不能落。 */
export function place(board, [r, c], color) {
  if (!inside(r, c) || board[r][c] !== EMPTY) return null;
  const next = cloneBoard(board);
  next[r][c] = color;
  return next;
}

export const emptyCells = (board) => {
  const cells = [];
  for (let r = 0; r < SIZE; r += 1) for (let c = 0; c < SIZE; c += 1) if (board[r][c] === EMPTY) cells.push([r, c]);
  return cells;
};

export const stonesOf = (board, color) => {
  const cells = [];
  for (let r = 0; r < SIZE; r += 1) for (let c = 0; c < SIZE; c += 1) if (board[r][c] === color) cells.push([r, c]);
  return cells;
};

export const isFull = (board) => board.every((row) => row.every((cell) => cell !== EMPTY));

/** 过这颗子的五连（或更长），没有就是 null。 */
export function winLine(board, [r, c]) {
  const color = board[r][c];
  if (color === EMPTY) return null;
  for (const [dr, dc] of DIRS) {
    const line = [[r, c]];
    for (let i = 1; inside(r + dr * i, c + dc * i) && board[r + dr * i][c + dc * i] === color; i += 1) line.push([r + dr * i, c + dc * i]);
    for (let i = 1; inside(r - dr * i, c - dc * i) && board[r - dr * i][c - dc * i] === color; i += 1) line.unshift([r - dr * i, c - dc * i]);
    if (line.length >= 5) return line;
  }
  return null;
}

/** 整盘找五连。染黑、抹子之后棋盘会突变，不能只看最后一手。 */
export function findWin(board) {
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const line = winLine(board, [r, c]);
      if (line) return { color: board[r][c], line };
    }
  }
  return null;
}

// ---------- 棋型表 ----------

export const SHAPE = { NONE: 0, SLEEP2: 1, OPEN2: 2, SLEEP3: 3, OPEN3: 4, FOUR: 5, OPEN4: 6, FIVE: 7 };
const VALUE = [0, 30, 250, 300, 2500, 3000, 100000, 1000000];

/** 窗口九格，中间是自己刚落的子。0 空 1 自己 2 挡住。 */
const memo = new Map();
const keyOfWindow = (w) => w.reduce((sum, digit) => sum * 3 + digit, 0);

function makesFive(w) {
  let run = 1;
  for (let i = 5; i < 9 && w[i] === 1; i += 1) run += 1;
  for (let i = 3; i >= 0 && w[i] === 1; i -= 1) run += 1;
  return run >= 5;
}

function classify(w) {
  const key = keyOfWindow(w);
  if (memo.has(key)) return memo.get(key);
  let shape = SHAPE.NONE;
  if (makesFive(w)) shape = SHAPE.FIVE;
  else {
    const after = [];
    let fives = 0;
    for (let i = 0; i < 9; i += 1) {
      if (w[i] !== 0) continue;
      const next = w.slice();
      next[i] = 1;
      const result = classify(next);
      if (result === SHAPE.FIVE) fives += 1;
      after.push(result);
    }
    const best = Math.max(0, ...after);
    if (fives >= 2) shape = SHAPE.OPEN4;
    else if (fives === 1) shape = SHAPE.FOUR;
    else if (best === SHAPE.OPEN4) shape = SHAPE.OPEN3;
    else if (best === SHAPE.FOUR) shape = SHAPE.SLEEP3;
    else if (best === SHAPE.OPEN3) shape = SHAPE.OPEN2;
    else if (best === SHAPE.SLEEP3) shape = SHAPE.SLEEP2;
  }
  memo.set(key, shape);
  return shape;
}

let table = null;
function shapeTable() {
  if (table) return table;
  table = new Uint8Array(3 ** 9);
  for (let key = 0; key < table.length; key += 1) {
    const w = [];
    for (let i = 0, rest = key; i < 9; i += 1) {
      w.unshift(rest % 3);
      rest = Math.floor(rest / 3);
    }
    if (w[4] === 1) table[key] = classify(w);
  }
  return table;
}

/** 四个方向各成什么形。这一格当成 color 的子来看。 */
export function shapesAt(board, [r, c], color) {
  const lut = shapeTable();
  return DIRS.map(([dr, dc]) => {
    let key = 0;
    for (let i = -4; i <= 4; i += 1) {
      const y = r + dr * i;
      const x = c + dc * i;
      const cell = i === 0 ? color : inside(y, x) ? board[y][x] : -1;
      key = key * 3 + (cell === color ? 1 : cell === EMPTY ? 0 : 2);
    }
    return lut[key];
  });
}

function scoreShapes(a, b, c, d) {
  let total = VALUE[a] + VALUE[b] + VALUE[c] + VALUE[d];
  const fours = (a === 5) + (b === 5) + (c === 5) + (d === 5);
  const threes = (a === 4) + (b === 4) + (c === 4) + (d === 4);
  if (fours >= 2) total += 90000;
  else if (fours && threes) total += 80000;
  else if (threes >= 2) total += 30000;
  return total;
}

/** 这颗子（或这一格）对 color 值多少。 */
export const pointValue = (board, cell, color) => scoreShapes(...shapesAt(board, cell, color));

/** 给刚落下的一手起个名字：five / open4 / four / doubleThree / three，都不是就是空串。 */
export function nameMove(board, cell, color) {
  const shapes = shapesAt(board, cell, color);
  if (shapes.includes(SHAPE.FIVE)) return "five";
  const fours = shapes.filter((s) => s === SHAPE.FOUR).length;
  if (shapes.includes(SHAPE.OPEN4) || fours >= 2) return "open4";
  if (fours) return "four";
  const threes = shapes.filter((s) => s === SHAPE.OPEN3).length;
  return threes >= 2 ? "doubleThree" : threes ? "three" : "";
}

// ---------- 搜索 ----------

class Position {
  constructor(board) {
    this.cells = new Int8Array(CELLS);
    this.shapes = [null, new Uint8Array(CELLS * 4), new Uint8Array(CELLS * 4)];
    this.scores = [null, new Int32Array(CELLS), new Int32Array(CELLS)];
    this.stones = 0;
    this.lut = shapeTable();
    for (let r = 0; r < SIZE; r += 1) {
      for (let c = 0; c < SIZE; c += 1) {
        this.cells[r * SIZE + c] = board[r][c];
        if (board[r][c]) this.stones += 1;
      }
    }
    for (let p = 0; p < CELLS; p += 1) {
      for (let d = 0; d < 4; d += 1) this.readShape(p, d);
      this.rescore(p);
    }
  }

  readShape(p, d) {
    const r = (p / SIZE) | 0;
    const c = p % SIZE;
    const [dr, dc] = DIRS[d];
    let black = 0;
    let white = 0;
    for (let i = -4; i <= 4; i += 1) {
      const y = r + dr * i;
      const x = c + dc * i;
      const out = y < 0 || x < 0 || y >= SIZE || x >= SIZE;
      const cell = out ? 3 : this.cells[y * SIZE + x];
      black = black * 3 + (i === 0 || cell === BLACK ? 1 : cell === EMPTY ? 0 : 2);
      white = white * 3 + (i === 0 || cell === WHITE ? 1 : cell === EMPTY ? 0 : 2);
    }
    this.shapes[BLACK][p * 4 + d] = this.lut[black];
    this.shapes[WHITE][p * 4 + d] = this.lut[white];
  }

  rescore(p) {
    for (let color = 1; color <= 2; color += 1) {
      const s = this.shapes[color];
      this.scores[color][p] = this.cells[p] ? 0 : scoreShapes(s[p * 4], s[p * 4 + 1], s[p * 4 + 2], s[p * 4 + 3]);
    }
  }

  set(p, color) {
    this.stones += color ? 1 : -1;
    this.cells[p] = color;
    const r = (p / SIZE) | 0;
    const c = p % SIZE;
    for (let d = 0; d < 4; d += 1) {
      const [dr, dc] = DIRS[d];
      for (let i = -4; i <= 4; i += 1) {
        const y = r + dr * i;
        const x = c + dc * i;
        if (y < 0 || x < 0 || y >= SIZE || x >= SIZE) continue;
        const q = y * SIZE + x;
        if (this.cells[q] && q !== p) continue;
        this.readShape(q, d);
        this.rescore(q);
      }
    }
  }
}

const FIVE = VALUE[SHAPE.FIVE];
const KILL = 80000;
const WIN = 10000000;
const midBonus = (p) => 10 - Math.abs(((p / SIZE) | 0) - 5) - Math.abs((p % SIZE) - 5);

/** 对方要成五就只剩一手可走；能成五就直接成五；否则按攻守合计排前几手。 */
function movesFor(pos, color, width) {
  const mine = pos.scores[color];
  const theirs = pos.scores[3 - color];
  let must = -1;
  const list = [];
  for (let p = 0; p < CELLS; p += 1) {
    if (pos.cells[p]) continue;
    if (mine[p] >= FIVE) return [p];
    if (theirs[p] >= FIVE) must = p;
    const value = mine[p] * 1.1 + theirs[p];
    if (value > 0 || pos.stones < 2) list.push([value + midBonus(p), p]);
  }
  if (must >= 0) return [must];
  if (!list.length) {
    for (let p = 0; p < CELLS; p += 1) if (!pos.cells[p]) list.push([midBonus(p), p]);
  }
  list.sort((a, b) => b[0] - a[0]);
  return list.slice(0, width).map(([, p]) => p);
}

/** 轮到 color 走时的静态分。先手的威胁比对面同样的威胁值钱。 */
function judge(pos, color) {
  const mine = pos.scores[color];
  const theirs = pos.scores[3 - color];
  let myBest = 0;
  let theirBest = 0;
  let theirFives = 0;
  let sum = 0;
  for (let p = 0; p < CELLS; p += 1) {
    if (pos.cells[p]) continue;
    if (mine[p] > myBest) myBest = mine[p];
    if (theirs[p] > theirBest) theirBest = theirs[p];
    if (theirs[p] >= FIVE) theirFives += 1;
    sum += Math.min(mine[p], 4000) - Math.min(theirs[p], 4000);
  }
  if (myBest >= FIVE) return WIN - 100;
  if (theirFives >= 2) return -(WIN - 200);
  if (theirFives === 0 && myBest >= KILL) return WIN / 10;
  if (theirFives === 1) sum -= 6000;
  return sum + myBest * 0.4 - theirBest * 0.3;
}

const OUT = Symbol("timeout");

function negamax(pos, color, depth, alpha, beta, ctx) {
  ctx.nodes += 1;
  if ((ctx.nodes & 127) === 0 && Date.now() > ctx.until) throw OUT;
  if (pos.stones >= CELLS) return 0;
  if (depth <= 0) return judge(pos, color);
  let best = -Infinity;
  for (const p of movesFor(pos, color, ctx.width)) {
    let value;
    if (pos.scores[color][p] >= FIVE) value = WIN + depth;
    else {
      pos.set(p, color);
      try {
        value = -negamax(pos, 3 - color, depth - 1, -beta, -alpha, ctx);
      } finally {
        pos.set(p, EMPTY);
      }
    }
    if (value > best) best = value;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

/** 连续冲四取胜。返回第一手，没有就是 -1。 */
function forcedFours(pos, color, depth, ctx) {
  ctx.nodes += 1;
  if ((ctx.nodes & 127) === 0 && Date.now() > ctx.until) return -1;
  const mine = pos.scores[color];
  const theirs = pos.scores[3 - color];
  let must = -1;
  const tries = [];
  for (let p = 0; p < CELLS; p += 1) {
    if (pos.cells[p]) continue;
    if (mine[p] >= FIVE) return p;
    if (theirs[p] >= FIVE) must = p;
    if (mine[p] >= VALUE[SHAPE.FOUR]) {
      const s = pos.shapes[color];
      if ([0, 1, 2, 3].some((d) => s[p * 4 + d] >= SHAPE.FOUR)) tries.push(p);
    }
  }
  if (depth <= 0) return -1;
  tries.sort((a, b) => mine[b] - mine[a]);
  for (const p of tries) {
    if (must >= 0 && p !== must) continue;
    pos.set(p, color);
    const replies = [];
    for (let q = 0; q < CELLS; q += 1) if (!pos.cells[q] && mine[q] >= FIVE) replies.push(q);
    let won = replies.length >= 2 && !replies.some((q) => theirs[q] >= FIVE) && !hasFive(pos, 3 - color);
    if (!won && replies.length === 1 && !hasFive(pos, 3 - color)) {
      pos.set(replies[0], 3 - color);
      won = forcedFours(pos, color, depth - 1, ctx) >= 0;
      pos.set(replies[0], EMPTY);
    }
    pos.set(p, EMPTY);
    if (won) return p;
  }
  return -1;
}

function hasFive(pos, color) {
  for (let p = 0; p < CELLS; p += 1) if (!pos.cells[p] && pos.scores[color][p] >= FIVE) return true;
  return false;
}

/** 四档棋力。普通只看一手，但冲四、活三照堵；往上才开始往深里算。 */
export const LEVELS = {
  normal: { depth: 1, width: 10, timeMs: 200, fours: 0, slack: 0.45 },
  hard: { depth: 4, width: 10, timeMs: 700, fours: 4, slack: 0 },
  hell: { depth: 6, width: 12, timeMs: 1400, fours: 8, slack: 0 },
  supreme: { depth: 8, width: 14, timeMs: 2200, fours: 12, slack: 0 },
};

const toCell = (p) => [(p / SIZE) | 0, p % SIZE];

/**
 * 顺序写死：自己成五 → 堵对面成五 → 自己活四/双杀 → 连续冲四 → 堵活三和双三 → 搜索布局。
 * 没有空位时返回 null。
 */
export function chooseMove(board, color, { level = "normal", random = Math.random, timeMs } = {}) {
  const conf = LEVELS[level] || LEVELS.normal;
  const pos = new Position(board);
  if (pos.stones >= CELLS) return null;
  if (!pos.cells[60] && pos.stones < 2) return toCell(60);
  const mine = pos.scores[color];
  const theirs = pos.scores[3 - color];
  let top = -1;
  let block = -1;
  let guard = -1;
  for (let p = 0; p < CELLS; p += 1) {
    if (pos.cells[p]) continue;
    if (top < 0 || mine[p] > mine[top]) top = p;
    if (block < 0 || theirs[p] > theirs[block]) block = p;
  }
  if (mine[top] >= FIVE) return toCell(top);
  if (theirs[block] >= FIVE) return toCell(block);
  if (mine[top] >= KILL) return toCell(top);

  const ctx = { nodes: 0, until: Date.now() + (timeMs ?? conf.timeMs), width: conf.width };
  if (conf.fours) {
    const strike = forcedFours(pos, color, conf.fours, ctx);
    if (strike >= 0) return toCell(strike);
  }

  const moves = movesFor(pos, color, conf.width);
  if (conf.depth <= 1) {
    // 冲四、活三必堵；双活三的交叉点，普通档有一半时候看漏。
    if (theirs[block] >= 30000 && (nameMove(board, toCell(block), 3 - color) !== "doubleThree" || random() < 0.5)) {
      guard = moves.reduce((a, b) => (theirs[b] + mine[b] > theirs[a] + mine[a] ? b : a));
      return toCell(guard);
    }
    const value = (p) => mine[p] * 1.1 + theirs[p] + midBonus(p);
    const best = value(moves[0]);
    const near = moves.filter((p) => value(p) >= best * (1 - conf.slack));
    return toCell(near[Math.floor(random() * near.length)]);
  }

  let best = moves[0];
  try {
    for (let depth = 2; depth <= conf.depth; depth += 2) {
      let alpha = -Infinity;
      let lead = best;
      for (const p of [best, ...moves.filter((m) => m !== best)]) {
        pos.set(p, color);
        let value;
        try {
          value = -negamax(pos, 3 - color, depth - 1, -Infinity, -alpha, ctx);
        } finally {
          pos.set(p, EMPTY);
        }
        if (value > alpha) {
          alpha = value;
          lead = p;
        }
      }
      best = lead;
      if (Math.abs(alpha) > WIN / 2) break;
    }
  } catch (error) {
    if (error !== OUT) throw error;
  }
  return toCell(best);
}

// ---------- 她要用的脏手段 ----------

/** 玩家这会儿非下不可的点：能成五、要堵她成五、能做活四、要堵她活三。没有就是 null。 */
export function criticalPoint(board, me) {
  const foe = opponent(me);
  let best = null;
  for (const cell of emptyCells(board)) {
    const mine = pointValue(board, cell, me);
    const theirs = pointValue(board, cell, foe);
    const rank = mine >= FIVE ? 4 : theirs >= FIVE ? 3 : mine >= KILL ? 2 : theirs >= KILL ? 1 : 0;
    if (rank && (!best || rank > best.rank)) best = { cell, rank, kind: ["", "block", "attack", "guard", "win"][rank] };
  }
  return best;
}

/** 离战场最远、对谁都没用的一格。专门留给他自己跳。 */
export function deadCell(board, away) {
  const [ar, ac] = away || CENTER;
  let best = null;
  for (const [r, c] of emptyCells(board)) {
    const far = Math.max(Math.abs(r - ar), Math.abs(c - ac)) * 10 + Math.abs(r - ar) + Math.abs(c - ac);
    const worth = pointValue(board, [r, c], WHITE) + pointValue(board, [r, c], BLACK);
    const score = far - Math.min(200, worth / 5);
    if (!best || score > best.score) best = { cell: [r, c], score };
  }
  return best?.cell || null;
}

/** 这一方最值钱的那颗子：连线最长、撑着活三的核心。拿掉它最疼。 */
export function keyStone(board, color) {
  let best = null;
  for (const cell of stonesOf(board, color)) {
    const value = pointValue(board, cell, color) + midBonus(cell[0] * SIZE + cell[1]) / 10;
    if (!best || value > best.value) best = { cell, value };
  }
  return best?.cell || null;
}

/** 刚下出来的那条线里，挑一颗最疼的。只在这一条线上挑，别的地方不动。 */
export function stoneToRuin(board, last, color) {
  const shapes = shapesAt(board, last, color);
  const top = shapes.indexOf(Math.max(...shapes));
  const [dr, dc] = DIRS[top];
  const line = [];
  for (let i = -4; i <= 4; i += 1) {
    const cell = [last[0] + dr * i, last[1] + dc * i];
    if (inside(...cell) && board[cell[0]][cell[1]] === color) line.push(cell);
  }
  const near = line.filter(([r, c]) => Math.max(Math.abs(r - last[0]), Math.abs(c - last[1])) <= 3);
  // 抹掉之后剩下的形最小，就是最疼的一颗。
  return near
    .map((cell) => {
      const gone = smear(board, cell, EMPTY);
      const rest = Math.max(0, ...near.filter((other) => other !== cell).map((other) => pointValue(gone, other, color)));
      return { cell, rest };
    })
    .sort((a, b) => a.rest - b.rest)[0]?.cell || last;
}

/** 染黑或者抹掉一颗子，返回新棋盘。 */
export function smear(board, [r, c], to) {
  const next = cloneBoard(board);
  next[r][c] = to;
  return next;
}

/** 偷偷摸摸那种：挑一颗不起眼的白子，别太值钱，也别一染就让她直接赢。 */
export function quietSwap(board, victim, last, random = Math.random) {
  const list = stonesOf(board, victim)
    .filter((cell) => !last || cell[0] !== last[0] || cell[1] !== last[1])
    .filter((cell) => !winLine(smear(board, cell, opponent(victim)), cell))
    .map((cell) => ({ cell, value: pointValue(board, cell, victim) }))
    .sort((a, b) => a.value - b.value);
  if (!list.length) return null;
  const pool = list.slice(0, Math.max(1, Math.ceil(list.length * 0.6)));
  return pool[Math.floor(random() * pool.length)].cell;
}
