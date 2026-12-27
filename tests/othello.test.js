import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MENU, RANKS, buildReceipt, formatYuan, makeCharge, rankFor, sumCharges } from "../src/bill.js";
import {
  BLACK,
  WHITE,
  applyMove,
  countStones,
  createBoard,
  isGameOver,
  legalMoves,
} from "../src/othello.js";
import { chooseMove, settleTribute, DIFFICULTIES } from "../src/ai.js";
import { LINES, HOWTO } from "../src/dialogue.js";

test("opening board is standard and black has four moves", () => {
  const board = createBoard();
  const counts = countStones(board);
  assert.equal(counts.black, 2);
  assert.equal(counts.white, 2);
  const moves = legalMoves(board, BLACK);
  assert.equal(moves.length, 4);
  const keys = moves.map((m) => `${m.r},${m.c}`).sort();
  assert.deepEqual(keys, ["2,3", "3,2", "4,5", "5,4"]);
});

test("a legal move flips the sandwiched stone", () => {
  const board = createBoard();
  const played = applyMove(board, 2, 3, BLACK);
  assert.ok(played);
  assert.equal(played.board[2][3], BLACK);
  assert.equal(played.board[3][3], BLACK);
  assert.equal(countStones(played.board).black, 4);
  assert.equal(countStones(played.board).white, 1);
});

test("illegal move is rejected", () => {
  const board = createBoard();
  assert.equal(applyMove(board, 0, 0, BLACK), null);
});

test("game is not over at the start", () => {
  assert.equal(isGameOver(createBoard()), false);
});

test("ai returns a legal opening move", () => {
  const board = createBoard();
  const move = chooseMove(board, BLACK, { depth: 3 });
  assert.ok(move);
  const legal = legalMoves(board, BLACK).some((m) => m.r === move.r && m.c === move.c);
  assert.equal(legal, true);
});

test("tribute uses virtual points and proxy bonus only on loss", () => {
  const win = settleTribute({
    hostStones: 20,
    playerStones: 30,
    pointsPerStone: 30,
    yields: 2,
    proxyAccepted: true,
  });
  assert.equal(win.base, 0);
  assert.equal(win.proxyBonus, 0);

  const loss = settleTribute({
    hostStones: 40,
    playerStones: 24,
    pointsPerStone: 30,
    yields: 1,
    proxyAccepted: true,
  });
  assert.equal(loss.base, 16 * 30);
  assert.ok(loss.yieldBonus > 0);
  assert.equal(loss.proxyBonus, Math.round((loss.base + loss.yieldBonus) * 0.5));
  assert.equal(loss.total, loss.base + loss.yieldBonus + loss.proxyBonus);
});

test("difficulty table matches the requested tiers", () => {
  assert.equal(DIFFICULTIES.normal.depth, 3);
  assert.equal(DIFFICULTIES.normal.objectMs, 3000);
  assert.equal(DIFFICULTIES.normal.pointsPerStone, 30);
  assert.equal(DIFFICULTIES.hard.depth, 6);
  assert.equal(DIFFICULTIES.hell.pointsPerStone, 100);
  assert.equal(DIFFICULTIES.hell.endgameEmpty, 10);
  assert.equal(DIFFICULTIES.supreme.hideLegal, true);
  assert.equal(DIFFICULTIES.supreme.temptChance, 0);
  assert.equal(DIFFICULTIES.supreme.stealChance, 0.1);
  assert.equal(DIFFICULTIES.hard.honeyOnce, true);
  assert.equal(DIFFICULTIES.hell.goodMoveEvery, 3);
  assert.equal(DIFFICULTIES.normal.tapTarget, 14);
  assert.equal(DIFFICULTIES.supreme.tapChance, 0);
});

test("rewritten lines stay original and avoid payment language", () => {
  const blob = `${JSON.stringify(LINES)}\n${HOWTO.join("\n")}`;
  for (const banned of ["ゆず", "柚子", "日元", "人民币", "收款", "转账", "二维码"]) {
    assert.equal(blob.includes(banned), false, banned);
  }
  assert.ok(LINES.greet.every((line) => line.length < 40));
  const retired = [
    "看见那个记号了吗？别装没看见♡",
    "放这儿。乖。",
    "……这一手，倒是不笨。",
    "下得很有勇气。勇气翻不了子。",
    "看着我。现在停下来，还来得及哦～",
    "你犹豫的时候，颜色已经换完了。",
    "来了呀～白子给你。今晚的账，绛夜来收♡",
    "这里♡ 听我的，会轻松一点～",
    "来啦～白子给你，今晚听绛夜的♡",
    "想好了就放嘛～绛夜看着你呢♡",
    "抓住了哦～连点，甩开绛夜♡",
    "数一数呀～差额，就是今晚的贡♡",
    "哈？不放这儿？杂鱼，自己扛。",
  ];
  for (const line of retired) {
    assert.equal(blob.includes(line), false, line);
  }
  for (const [kind, list] of Object.entries(LINES)) {
    assert.ok(list.length >= 3, kind);
  }
});

const BLACKLIST = [
  "杂鱼", "求你了嘛", "脑子进水", "尾巴收好", "好孩子",
  "贡奴", "献一局", "献上", "姓绛", "裁定", "认账",
  "蜜色", "发甜", "整盘都黄", "黄的退了", "停住蜜色",
  "白子又翻过来了", "黑的又多一排", "颜色换好了", "手劲还行", "这局白子压过黑子",
  "虚拟点数", "没有真实收付",
];

test("retired wording is gone everywhere except the age gate", () => {
  const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
  const page = read("index.html");
  const gate = page.match(/<section[^>]*id="gate"[\s\S]*?<\/section>/)?.[0];
  assert.ok(gate?.includes("虚拟点数"));
  const files = ["src/game.js", "src/dialogue.js", "src/bill.js", "src/ai.js", "src/stage.js", "src/audio.js", "styles.css"];
  const texts = [["index.html", page.replace(gate, "")], ...files.map((file) => [file, read(file)])];
  for (const [file, text] of texts) {
    for (const word of BLACKLIST) assert.equal(text.includes(word), false, `${file}: ${word}`);
  }
});

test("difficulty blurbs never leak how the opponent works", () => {
  for (const diff of Object.values(DIFFICULTIES)) {
    assert.doesNotMatch(diff.blurb, /手搜索|向前|几手|概率|机会|秒|成|%|\d/);
  }
});

test("charges scale with the stake and always name an item", () => {
  for (const kind of Object.keys(MENU)) {
    const cheap = makeCharge(kind, { diffId: "normal", rng: () => 0 });
    const steep = makeCharge(kind, { diffId: "supreme", rng: () => 0 });
    assert.ok(cheap.amount > 0 && Number.isInteger(cheap.amount), kind);
    assert.ok(steep.amount > cheap.amount, kind);
    assert.ok(cheap.reason && cheap.item, kind);
  }
  assert.equal(formatYuan(1280), "¥1,280");
});

test("titles unlock exactly on their thresholds", () => {
  RANKS.forEach((rank, index) => {
    assert.equal(rankFor(rank.at).rank.name, rank.name);
    if (index) assert.equal(rankFor(rank.at - 1).rank.name, RANKS[index - 1].name);
  });
  assert.equal(rankFor(RANKS.at(-1).at * 9).next, null);
});

test("the receipt adds up", () => {
  const entries = ["steal", "steal", "follow"].map((kind) => makeCharge(kind, { diffId: "hard", rng: () => 0.4 }));
  const settlement = settleTribute({ hostStones: 44, playerStones: 20, pointsPerStone: 30, yields: 1, proxyAccepted: true });
  const receipt = buildReceipt({ settlement, entries, hostStones: 44, playerStones: 20, pointsPerStone: 30 });
  assert.ok(Number.isInteger(receipt.total) && receipt.due > 0);
  assert.equal(receipt.addOns, sumCharges(entries));
  assert.equal(receipt.total, receipt.due + receipt.addOns);
  assert.equal(receipt.rows.reduce((sum, row) => sum + row.amount, 0), receipt.total);
  const amount = (label) => receipt.rows.find((row) => row.label === label).amount;
  assert.equal(amount("代下加成"), amount("棋差买单") / 2);
});
