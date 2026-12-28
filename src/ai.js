import {
  BLACK,
  WHITE,
  EMPTY,
  SIZE,
  applyMove,
  cloneBoard,
  countStones,
  legalMoves,
  opponent,
} from "./othello.js";

const WEIGHTS = [
  [120, -25, 20, 5, 5, 20, -25, 120],
  [-25, -45, -5, -5, -5, -5, -45, -25],
  [20, -5, 15, 3, 3, 15, -5, 20],
  [5, -5, 3, 3, 3, 3, -5, 5],
  [5, -5, 3, 3, 3, 3, -5, 5],
  [20, -5, 15, 3, 3, 15, -5, 20],
  [-25, -45, -5, -5, -5, -5, -45, -25],
  [120, -25, 20, 5, 5, 20, -25, 120],
];

function isCorner(r, c) {
  return (r === 0 || r === 7) && (c === 0 || c === 7);
}

const FLAT_DIRS = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1], [0, 1],
  [1, -1], [1, 0], [1, 1],
];

function flatten(board) {
  const flat = new Int8Array(64);
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) flat[(r << 3) + c] = board[r][c];
  }
  return flat;
}

function flipsAt(flat, idx, color) {
  if (flat[idx] !== EMPTY) return null;
  const other = opponent(color);
  const r0 = idx >> 3;
  const c0 = idx & 7;
  const flips = [];
  for (let d = 0; d < 8; d += 1) {
    const dr = FLAT_DIRS[d][0];
    const dc = FLAT_DIRS[d][1];
    let r = r0 + dr;
    let c = c0 + dc;
    const line = [];
    while (r >= 0 && r < 8 && c >= 0 && c < 8 && flat[(r << 3) + c] === other) {
      line.push((r << 3) + c);
      r += dr;
      c += dc;
    }
    if (line.length && r >= 0 && r < 8 && c >= 0 && c < 8 && flat[(r << 3) + c] === color) {
      for (let i = 0; i < line.length; i += 1) flips.push(line[i]);
    }
  }
  return flips.length ? flips : null;
}

function isLegal(flat, idx, color) {
  if (flat[idx] !== EMPTY) return false;
  const other = opponent(color);
  const r0 = idx >> 3;
  const c0 = idx & 7;
  for (let d = 0; d < 8; d += 1) {
    const dr = FLAT_DIRS[d][0];
    const dc = FLAT_DIRS[d][1];
    let r = r0 + dr;
    let c = c0 + dc;
    let seen = 0;
    while (r >= 0 && r < 8 && c >= 0 && c < 8 && flat[(r << 3) + c] === other) {
      seen += 1;
      r += dr;
      c += dc;
    }
    if (seen && r >= 0 && r < 8 && c >= 0 && c < 8 && flat[(r << 3) + c] === color) return true;
  }
  return false;
}

function countLegal(flat, color) {
  let n = 0;
  for (let i = 0; i < 64; i += 1) if (isLegal(flat, i, color)) n += 1;
  return n;
}

function genMoves(flat, color) {
  const moves = [];
  for (let i = 0; i < 64; i += 1) {
    const flips = flipsAt(flat, i, color);
    if (!flips) continue;
    moves.push({ i, r: i >> 3, c: i & 7, flips });
  }
  moves.sort((a, b) => {
    const ac = isCorner(a.r, a.c) ? 1 : 0;
    const bc = isCorner(b.r, b.c) ? 1 : 0;
    if (ac !== bc) return bc - ac;
    return WEIGHTS[b.r][b.c] - WEIGHTS[a.r][a.c];
  });
  return moves;
}

function countFlat(flat) {
  let black = 0;
  let white = 0;
  let empty = 0;
  for (let i = 0; i < 64; i += 1) {
    if (flat[i] === BLACK) black += 1;
    else if (flat[i] === WHITE) white += 1;
    else empty += 1;
  }
  return { black, white, empty };
}

function evaluateFlat(flat, color) {
  const other = opponent(color);
  const counts = countFlat(flat);
  const myMoves = countLegal(flat, color);
  const theirMoves = countLegal(flat, other);
  if (myMoves === 0 && theirMoves === 0) {
    const mine = color === BLACK ? counts.black : counts.white;
    const theirs = color === BLACK ? counts.white : counts.black;
    return (mine - theirs) * 1000;
  }

  let positional = 0;
  let myCorners = 0;
  let theirCorners = 0;
  for (let i = 0; i < 64; i += 1) {
    const r = i >> 3;
    const c = i & 7;
    if (flat[i] === color) {
      positional += WEIGHTS[r][c];
      if (isCorner(r, c)) myCorners += 1;
    } else if (flat[i] === other) {
      positional -= WEIGHTS[r][c];
      if (isCorner(r, c)) theirCorners += 1;
    }
  }

  const mobility = (myMoves - theirMoves) * 12;
  const corners = (myCorners - theirCorners) * 80;
  const discs = color === BLACK
    ? counts.black - counts.white
    : counts.white - counts.black;
  const late = counts.empty <= 12 ? discs * 8 : discs * 1.5;
  return positional + mobility + corners + late;
}

export function evaluate(board, color) {
  return evaluateFlat(flatten(board), color);
}

function orderMoves(moves) {
  return moves.slice().sort((a, b) => {
    const ac = isCorner(a.r, a.c) ? 1 : 0;
    const bc = isCorner(b.r, b.c) ? 1 : 0;
    if (ac !== bc) return bc - ac;
    return WEIGHTS[b.r][b.c] - WEIGHTS[a.r][a.c];
  });
}

function makeMove(flat, move, color) {
  flat[move.i] = color;
  for (let i = 0; i < move.flips.length; i += 1) flat[move.flips[i]] = color;
}

function unmakeMove(flat, move, other) {
  flat[move.i] = EMPTY;
  for (let i = 0; i < move.flips.length; i += 1) flat[move.flips[i]] = other;
}

function search(flat, color, depth, alpha, beta, maximizing, rootColor, deadline) {
  if (deadline && Date.now() > deadline) {
    return { score: evaluateFlat(flat, rootColor), timedOut: true };
  }
  if (depth === 0) return { score: evaluateFlat(flat, rootColor), timedOut: false };
  const moves = genMoves(flat, color);
  const other = opponent(color);
  if (!moves.length) {
    if (!countLegal(flat, other)) {
      return { score: evaluateFlat(flat, rootColor), timedOut: false };
    }
    return search(flat, other, depth - 1, alpha, beta, !maximizing, rootColor, deadline);
  }

  let best = maximizing ? -Infinity : Infinity;
  for (let m = 0; m < moves.length; m += 1) {
    const move = moves[m];
    makeMove(flat, move, color);
    const result = search(flat, other, depth - 1, alpha, beta, !maximizing, rootColor, deadline);
    unmakeMove(flat, move, other);
    if (result.timedOut) return result;
    if (maximizing) {
      if (result.score > best) best = result.score;
      if (best > alpha) alpha = best;
    } else {
      if (result.score < best) best = result.score;
      if (best < beta) beta = best;
    }
    if (beta <= alpha) break;
  }
  return { score: best, timedOut: false };
}

export function chooseMove(board, color, options = {}) {
  const {
    depth = 3,
    endgameEmpty = 0,
    timeMs = 0,
    perfect = false,
  } = options;
  const moves = legalMoves(board, color);
  if (!moves.length) return null;

  const empty = countStones(board).empty;
  let useDepth = depth;
  if (endgameEmpty && empty <= endgameEmpty) useDepth = empty;
  if (perfect && empty <= 12) useDepth = empty;
  const searchBudget = endgameEmpty && empty <= endgameEmpty
    ? Math.max(timeMs, 1600)
    : perfect && empty <= 12
      ? Math.max(timeMs, 1800)
      : timeMs;

  const deadline = searchBudget ? Date.now() + searchBudget : 0;
  const flat = flatten(board);
  const rootMoves = genMoves(flat, color);
  let bestMove = rootMoves[0];
  let bestScore = -Infinity;
  const maxDepth = Math.max(1, useDepth);

  const startDepth = searchBudget ? 1 : maxDepth;
  for (let d = startDepth; d <= maxDepth; d += 1) {
    let localBest = bestMove;
    let localScore = -Infinity;
    let timedOut = false;
    for (let m = 0; m < rootMoves.length; m += 1) {
      const move = rootMoves[m];
      makeMove(flat, move, color);
      const result = search(flat, opponent(color), d - 1, -Infinity, Infinity, false, color, deadline);
      unmakeMove(flat, move, opponent(color));
      if (result.timedOut) {
        timedOut = true;
        break;
      }
      if (result.score > localScore) {
        localScore = result.score;
        localBest = move;
      }
    }
    if (timedOut) break;
    bestMove = localBest;
    bestScore = localScore;
    if (!searchBudget) break;
  }

  return { r: bestMove.r, c: bestMove.c, score: bestScore };
}

export function chooseHelpfulMove(board, playerColor = WHITE) {
  const moves = legalMoves(board, playerColor);
  if (!moves.length) return null;
  let worst = moves[0];
  let worstScore = Infinity;
  for (const move of moves) {
    const next = applyMove(board, move.r, move.c, playerColor).board;
    const host = chooseMove(next, opponent(playerColor), { depth: 2 });
    let score = evaluate(next, playerColor);
    if (host) {
      const after = applyMove(next, host.r, host.c, opponent(playerColor)).board;
      score = evaluate(after, playerColor);
    }
    if (isCorner(move.r, move.c)) score += 40;
    if (score < worstScore) {
      worstScore = score;
      worst = move;
    }
  }
  return worst;
}

export function chooseTemptCell(board, playerColor = WHITE) {
  const moves = legalMoves(board, playerColor);
  if (!moves.length) return null;
  const ranked = moves
    .map((move) => {
      const next = applyMove(board, move.r, move.c, playerColor).board;
      let score = evaluate(next, playerColor);
      if (isCorner(move.r, move.c)) score += 200;
      if ((move.r === 0 || move.r === 7 || move.c === 0 || move.c === 7) && !isCorner(move.r, move.c)) {
        score += 10;
      }
      return { move, score };
    })
    .sort((a, b) => a.score - b.score);
  return ranked[0].move;
}

export function stealStone(board, victimColor = WHITE) {
  const cells = [];
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      if (board[r][c] === victimColor && !isCorner(r, c)) cells.push({ r, c });
    }
  }
  const pool = cells.length ? cells : [];
  if (!pool.length) {
    for (let r = 0; r < SIZE; r += 1) {
      for (let c = 0; c < SIZE; c += 1) {
        if (board[r][c] === victimColor) pool.push({ r, c });
      }
    }
  }
  if (!pool.length) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function seizeMany(board, victimColor = WHITE, ratio = 0.45) {
  const next = cloneBoard(board);
  const cells = [];
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      if (next[r][c] === victimColor && !isCorner(r, c)) cells.push({ r, c });
    }
  }
  shuffle(cells);
  const take = Math.max(1, Math.round(cells.length * ratio));
  const taken = cells.slice(0, Math.min(take, cells.length));
  const thief = opponent(victimColor);
  for (const { r, c } of taken) next[r][c] = thief;
  return { board: next, taken };
}

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
}

/** 他最值钱的一颗：角 > 边 > 权重高的格子。送她一子时拿的就是这颗。 */
export function keyStone(board, color) {
  let best = null;
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      if (board[r][c] !== color) continue;
      const edgeR = r === 0 || r === SIZE - 1;
      const edgeC = c === 0 || c === SIZE - 1;
      const value = (edgeR && edgeC ? 100 : edgeR || edgeC ? 40 : 0) + 8 - Math.abs(r - 3.5) - Math.abs(c - 3.5);
      if (!best || value > best.value) best = { cell: { r, c }, value };
    }
  }
  return best?.cell || null;
}

/** 四档难度。带 gomoku、smear、forbid、dead 字样的只管五子棋和送死格，其余两种棋共用。 */
export const DIFFICULTIES = {
  normal: {
    id: "normal",
    name: "普通",
    depth: 3,
    endgameEmpty: 0,
    timeMs: 0,
    perfect: false,
    cheatEvery: 3,
    cheatChance: 1,
    fakeShake: 0.1,
    objectMs: 3000,
    popupChance: 0.14,
    curtainChance: 0,
    temptChance: 0.42,
    offerChance: 0.22,
    tapEvery: 4,
    tapChance: 0.55,
    tapTarget: 14,
    tapWindowMs: 5000,
    goodMoveEvery: 0,
    hideLegal: false,
    stealChance: 0,
    poolEvery: 6,
    poolMs: 11000,
    pressEvery: 3,
    resistTaps: 6,
    smearChance: 0.75,
    smearCap: 2,
    forbidChance: 0.5,
    deadChance: 0.7,
    doubleMove: 0,
    blurb: "慢慢来。你这点余额，不急。",
    gomokuBlurb: "赢面给你看一眼，然后我来拿。",
  },
  hard: {
    id: "hard",
    name: "困难",
    depth: 6,
    endgameEmpty: 0,
    timeMs: 1400,
    perfect: false,
    cheatEvery: 2,
    cheatChance: 1,
    fakeShake: 0.1,
    objectMs: 2000,
    popupChance: 0.2,
    curtainChance: 0.12,
    temptChance: 0.55,
    offerChance: 0.3,
    tapEvery: 3,
    tapChance: 0.7,
    tapTarget: 18,
    tapWindowMs: 4800,
    goodMoveEvery: 0,
    hideLegal: false,
    stealChance: 0,
    poolEvery: 5,
    poolMs: 10000,
    pressEvery: 3,
    resistTaps: 8,
    smearChance: 0.8,
    smearCap: 3,
    forbidChance: 0.7,
    deadChance: 0.75,
    doubleMove: 0,
    blurb: "别走神。走一次，扣一次。",
    gomokuBlurb: "你连一颗，我废一颗。再收你钱。",
  },
  hell: {
    id: "hell",
    name: "地狱",
    depth: 8,
    endgameEmpty: 10,
    timeMs: 4500,
    perfect: false,
    cheatEvery: 1,
    cheatChance: 0.6,
    fakeShake: 0.1,
    objectMs: 1600,
    popupChance: 0.24,
    curtainChance: 0.28,
    temptChance: 0.62,
    offerChance: 0.34,
    tapEvery: 2,
    tapChance: 0.28,
    tapTarget: 22,
    tapWindowMs: 4500,
    goodMoveEvery: 3,
    hideLegal: false,
    stealChance: 0,
    poolEvery: 4,
    poolMs: 9000,
    pressEvery: 2,
    resistTaps: 10,
    smearChance: 0.9,
    smearCap: 4,
    forbidChance: 0.85,
    deadChance: 0.8,
    doubleMove: 0.12,
    blurb: "进来就别看余额了。看了也留不住。",
    gomokuBlurb: "你快赢的时候，才是最贵的时候。",
  },
  supreme: {
    id: "supreme",
    name: "至高",
    depth: 9,
    endgameEmpty: 12,
    timeMs: 5200,
    perfect: true,
    cheatEvery: 1,
    cheatChance: 0.35,
    fakeShake: 0.1,
    objectMs: 1500,
    popupChance: 0.28,
    curtainChance: 0.34,
    temptChance: 0.68,
    offerChance: 0.38,
    tapEvery: 2,
    tapChance: 0.42,
    tapTarget: 24,
    tapWindowMs: 4400,
    goodMoveEvery: 3,
    hideLegal: true,
    stealChance: 0.1,
    poolEvery: 3,
    poolMs: 8000,
    pressEvery: 2,
    resistTaps: 12,
    smearChance: 0.95,
    smearCap: 5,
    forbidChance: 1,
    deadChance: 0.85,
    doubleMove: 0.2,
    blurb: "我不陪你玩。我是来收账的。",
    gomokuBlurb: "别想赢。来这儿，就是给我送钱的。",
  },
};
