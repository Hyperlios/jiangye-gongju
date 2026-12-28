import test from "node:test";
import assert from "node:assert/strict";
import {
  BLACK,
  EMPTY,
  SIZE,
  WHITE,
  chooseMove,
  createBoard,
  criticalPoint,
  deadCell,
  emptyCells,
  findWin,
  isFull,
  keyStone,
  nameMove,
  place,
  quietSwap,
  smear,
  stoneToRuin,
  stonesOf,
  winLine,
} from "../src/gomoku.js";
import { countStones } from "../src/othello.js";

const LEVELS = ["normal", "hard", "hell", "supreme"];

/** 摆一个局面：put({ w: [[5,5]], b: [[0,0]] })。 */
function put({ w = [], b = [] }) {
  const board = createBoard();
  for (const [r, c] of w) board[r][c] = WHITE;
  for (const [r, c] of b) board[r][c] = BLACK;
  return board;
}
const at = (cell, list) => list.some(([r, c]) => cell && cell[0] === r && cell[1] === c);
const move = (board, level) => chooseMove(board, BLACK, { level, timeMs: 250, random: () => 0.5 });

test("the board is 11 by 11 and stones only land on empty points", () => {
  const board = createBoard();
  assert.equal(SIZE, 11);
  assert.equal(board.length, 11);
  assert.ok(board.every((row) => row.length === 11 && row.every((cell) => cell === EMPTY)));
  const next = place(board, [5, 5], BLACK);
  assert.equal(next[5][5], BLACK);
  assert.equal(board[5][5], EMPTY, "the old board is untouched");
  assert.equal(place(next, [5, 5], WHITE), null);
  assert.equal(place(next, [11, 0], WHITE), null);
  assert.equal(place(next, [0, -1], WHITE), null);
});

test("five in a row wins across, down and on both diagonals", () => {
  const lines = {
    across: (i) => [3, 2 + i],
    down: (i) => [6 + i, 10],
    falling: (i) => [i, i],
    rising: (i) => [10 - i, i],
  };
  for (const [name, cell] of Object.entries(lines)) {
    const four = put({ w: [0, 1, 2, 3].map(cell) });
    assert.equal(findWin(four), null, `${name}: four is not enough`);
    const five = place(four, cell(4), WHITE);
    assert.equal(findWin(five).color, WHITE, name);
    assert.equal(findWin(five).line.length, 5, name);
    assert.ok(winLine(five, cell(4)), name);
  }
});

test("a broken or mixed line does not win, and a full board without five is a draw", () => {
  assert.equal(findWin(put({ w: [[4, 0], [4, 1], [4, 3], [4, 4], [4, 5]] })), null);
  assert.equal(findWin(put({ w: [[4, 0], [4, 1], [4, 3], [4, 4]], b: [[4, 2]] })), null);
  const board = createBoard().map((row, r) => row.map((_, c) => ((c + 2 * r) % 4 < 2 ? BLACK : WHITE)));
  assert.equal(isFull(board), true);
  assert.equal(findWin(board), null);
  assert.equal(chooseMove(board, BLACK, { level: "normal" }), null);
});

test("threats are named before the stone lands", () => {
  assert.equal(nameMove(put({ w: [[5, 3], [5, 4], [5, 5], [5, 6]] }), [5, 7], WHITE), "five");
  assert.equal(nameMove(put({ w: [[5, 4], [5, 5], [5, 6]] }), [5, 7], WHITE), "open4");
  assert.equal(nameMove(put({ w: [[5, 4], [5, 5], [5, 6]], b: [[5, 3]] }), [5, 7], WHITE), "four");
  assert.equal(nameMove(put({ w: [[5, 4], [5, 5]] }), [5, 6], WHITE), "three");
  assert.equal(nameMove(put({ w: [[5, 4], [5, 5], [3, 6], [4, 6]] }), [5, 6], WHITE), "doubleThree");
  assert.equal(nameMove(createBoard(), [0, 0], WHITE), "");
});

test("every level finishes its own five first, even when the player threatens one", () => {
  const board = put({ b: [[2, 2], [2, 3], [2, 4], [2, 5]], w: [[7, 2], [7, 3], [7, 4], [7, 5]] });
  for (const level of LEVELS) assert.ok(at(move(board, level), [[2, 1], [2, 6]]), level);
});

test("every level blocks a four", () => {
  const board = put({ w: [[7, 3], [7, 4], [7, 5], [7, 6]], b: [[7, 2], [2, 2], [3, 8]] });
  for (const level of LEVELS) assert.deepEqual(move(board, level), [7, 7], level);
});

test("every level answers an open three", () => {
  const board = put({ w: [[5, 4], [5, 5], [5, 6]], b: [[1, 1], [9, 9]] });
  for (const level of LEVELS) assert.ok(at(move(board, level), [[5, 2], [5, 3], [5, 7], [5, 8]]), level);
});

test("every level turns its own open three into an open four", () => {
  const board = put({ b: [[5, 4], [5, 5], [5, 6]], w: [[1, 1], [9, 9], [1, 9]] });
  for (const level of LEVELS) assert.ok(at(move(board, level), [[5, 3], [5, 7]]), level);
});

test("she opens near the centre and never returns an illegal point", () => {
  for (const level of LEVELS) {
    const [r, c] = move(createBoard(), level);
    assert.ok(Math.abs(r - 5) <= 1 && Math.abs(c - 5) <= 1, level);
  }
  let board = createBoard();
  let color = BLACK;
  for (let i = 0; i < 40 && !findWin(board); i += 1) {
    const cell = chooseMove(board, color, { level: "normal" });
    const next = place(board, cell, color);
    assert.ok(next, `move ${i}`);
    board = next;
    color = color === BLACK ? WHITE : BLACK;
  }
});

test("the critical point sees wins and forced blocks, in that order", () => {
  const four = [[5, 3], [5, 4], [5, 5], [5, 6]];
  assert.equal(criticalPoint(createBoard(), WHITE), null);
  assert.equal(criticalPoint(put({ w: four }), WHITE).kind, "win");
  assert.equal(criticalPoint(put({ b: four }), WHITE).kind, "guard");
  assert.equal(criticalPoint(put({ w: four, b: [[8, 3], [8, 4], [8, 5], [8, 6]] }), WHITE).kind, "win");
});

test("the dead cell is empty, far away and worth nothing", () => {
  const board = put({ w: [[5, 3], [5, 4], [5, 5], [5, 6]], b: [[4, 4], [6, 5]] });
  const { cell } = criticalPoint(board, WHITE);
  const dead = deadCell(board, cell);
  assert.equal(board[dead[0]][dead[1]], EMPTY);
  assert.ok(Math.max(Math.abs(dead[0] - cell[0]), Math.abs(dead[1] - cell[1])) >= 4);
  assert.equal(nameMove(board, dead, WHITE), "");
  // 跳进去之后，赢面真的留给了她。
  assert.equal(findWin(place(board, dead, WHITE)), null);
});

test("smearing the key stone kills the three it was holding", () => {
  const board = put({ w: [[5, 4], [5, 5], [5, 6]], b: [[2, 2], [8, 3]] });
  const cell = stoneToRuin(board, [5, 6], WHITE);
  assert.ok(at(cell, [[5, 4], [5, 5], [5, 6]]));
  for (const to of [BLACK, EMPTY]) {
    const ruined = smear(board, cell, to);
    assert.equal(ruined[cell[0]][cell[1]], to);
    assert.equal(stonesOf(ruined, WHITE).length, 2);
    for (const spot of emptyCells(ruined)) {
      assert.ok(!["open4", "five"].includes(nameMove(ruined, spot, WHITE)), `${spot}`);
    }
  }
  assert.equal(stonesOf(board, WHITE).length, 3, "the old board is untouched");
});

test("handing her a stone gives away the one that mattered", () => {
  const board = put({ w: [[5, 4], [5, 5], [5, 6], [0, 0], [10, 10]], b: [[2, 2]] });
  const key = keyStone(board, WHITE);
  assert.ok(at(key, [[5, 4], [5, 5], [5, 6]]));
  const given = smear(board, key, BLACK);
  assert.equal(stonesOf(given, BLACK).length, 2);
  assert.equal(stonesOf(given, WHITE).length, 4);
  assert.equal(keyStone(createBoard(), WHITE), null);
});

test("the quiet swap takes a real stone, never the last one, never an instant win", () => {
  const board = put({ w: [[5, 5], [2, 7], [8, 1]], b: [[5, 1], [5, 2], [5, 3], [5, 4]] });
  for (const roll of [0, 0.3, 0.6, 0.99]) {
    const cell = quietSwap(board, WHITE, [8, 1], () => roll);
    assert.ok(at(cell, [[2, 7]]), `${cell}`);
  }
  assert.equal(quietSwap(createBoard(), WHITE, null), null);
});

test("棋子数按棋盘实际尺寸算，11×11 的边线也算进去", () => {
  const board = createBoard();
  board[0][0] = BLACK;
  board[10][10] = WHITE;
  board[9][0] = WHITE;
  board[3][10] = BLACK;
  assert.deepEqual(countStones(board), { black: 2, white: 2, empty: 117 });
});
