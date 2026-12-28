export const SIZE = 8;
export const EMPTY = 0;
export const BLACK = 1;
export const WHITE = 2;

export const DIRS = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1], [0, 1],
  [1, -1], [1, 0], [1, 1],
];

export function opponent(color) {
  return color === BLACK ? WHITE : BLACK;
}

export function cloneBoard(board) {
  return board.map((row) => row.slice());
}

export function createBoard() {
  const board = Array.from({ length: SIZE }, () => Array(SIZE).fill(EMPTY));
  board[3][3] = WHITE;
  board[3][4] = BLACK;
  board[4][3] = BLACK;
  board[4][4] = WHITE;
  return board;
}

export function inBounds(r, c) {
  return r >= 0 && r < SIZE && c >= 0 && c < SIZE;
}

export function flipsFor(board, r, c, color) {
  if (!inBounds(r, c) || board[r][c] !== EMPTY) return [];
  const other = opponent(color);
  const flips = [];
  for (const [dr, dc] of DIRS) {
    const line = [];
    let rr = r + dr;
    let cc = c + dc;
    while (inBounds(rr, cc) && board[rr][cc] === other) {
      line.push([rr, cc]);
      rr += dr;
      cc += dc;
    }
    if (line.length && inBounds(rr, cc) && board[rr][cc] === color) {
      flips.push(...line);
    }
  }
  return flips;
}

export function legalMoves(board, color) {
  const moves = [];
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const flips = flipsFor(board, r, c, color);
      if (flips.length) moves.push({ r, c, flips });
    }
  }
  return moves;
}

export function applyMove(board, r, c, color) {
  const flips = flipsFor(board, r, c, color);
  if (!flips.length) return null;
  const next = cloneBoard(board);
  next[r][c] = color;
  for (const [fr, fc] of flips) next[fr][fc] = color;
  return { board: next, flips };
}

export function countStones(board) {
  let black = 0;
  let white = 0;
  let empty = 0;
  // 两种棋盘共用（8×8 与 11×11），按实际尺寸数。
  for (const row of board) {
    for (const cell of row) {
      if (cell === BLACK) black += 1;
      else if (cell === WHITE) white += 1;
      else empty += 1;
    }
  }
  return { black, white, empty };
}

export function hasMove(board, color) {
  return legalMoves(board, color).length > 0;
}

export function isGameOver(board) {
  return !hasMove(board, BLACK) && !hasMove(board, WHITE);
}

export function winnerOf(board) {
  const { black, white } = countStones(board);
  if (black > white) return BLACK;
  if (white > black) return WHITE;
  return EMPTY;
}

export function listColor(board, color) {
  const cells = [];
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      if (board[r][c] === color) cells.push({ r, c });
    }
  }
  return cells;
}

export function keyOf(r, c) {
  return `${r},${c}`;
}
