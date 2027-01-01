import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import {
  BIG_FLIP,
  CHARGES,
  QUOTE_KINDS,
  QUOTE_TIERS,
  RANKS,
  SLIP_CAP,
  STAKES,
  accountState,
  answerQuote,
  buildClearing,
  confirmLabel,
  finalLine,
  flipFee,
  formatYuan,
  hang,
  makeLine,
  makeQuote,
  nice,
  openAccount,
  pay,
  poolAmount,
  poolBurst,
  POOL_TICK,
  priceOf,
  quoteAmount,
  rankFor,
  shouldAsk,
  signClause,
  slipRoom,
  sumLines,
} from "../src/bill.js";
import {
  BLACK,
  WHITE,
  applyMove,
  countStones,
  createBoard,
  isGameOver,
  legalMoves,
} from "../src/othello.js";
import { chooseMove, DIFFICULTIES } from "../src/ai.js";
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

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const page = read("index.html");
const gate = page.match(/<section[^>]*id="gate"[\s\S]*?<\/section>/)?.[0] ?? "";
const TIERS = Object.keys(STAKES);

// ---------- 难度 ----------

test("difficulty table keeps the opponent strength of each tier", () => {
  assert.deepEqual(Object.keys(DIFFICULTIES), TIERS);
  assert.equal(DIFFICULTIES.normal.depth, 3);
  assert.equal(DIFFICULTIES.normal.objectMs, 3000);
  assert.equal(DIFFICULTIES.normal.tapTarget, 14);
  assert.equal(DIFFICULTIES.hard.depth, 6);
  assert.equal(DIFFICULTIES.hell.endgameEmpty, 10);
  assert.equal(DIFFICULTIES.hell.goodMoveEvery, 3);
  assert.equal(DIFFICULTIES.supreme.hideLegal, true);
});

test("supreme runs every event, at least as hard as the tier below", () => {
  const { hell, supreme } = DIFFICULTIES;
  for (const key of ["popupChance", "curtainChance", "temptChance", "offerChance"]) {
    assert.ok(supreme[key] > 0, key);
    assert.ok(supreme[key] >= hell[key], `${key} vs hell`);
  }
  for (const key of ["tapEvery", "goodMoveEvery", "poolEvery", "pressEvery"]) {
    assert.ok(supreme[key] > 0, key);
    assert.ok(supreme[key] <= hell[key], `${key} vs hell`);
  }
  assert.ok(supreme.tapTarget / supreme.tapWindowMs > hell.tapTarget / hell.tapWindowMs);
  assert.ok(supreme.objectMs < hell.objectMs);
  assert.ok(STAKES.supreme.rate > STAKES.hell.rate);
});

test("the title page shows the real opening balances", () => {
  for (const { opening, label } of Object.values(STAKES)) {
    assert.ok(page.includes(`底注 ${label} · 余额 ${formatYuan(opening)}`), label);
  }
  assert.deepEqual(TIERS.map((id) => STAKES[id].opening), [500, 800, 1500, 3000]);
  assert.deepEqual(TIERS.map((id) => STAKES[id].rate), [1, 1.5, 2.5, 4]);
});

test("difficulty blurbs never leak how the opponent works", () => {
  for (const diff of Object.values(DIFFICULTIES)) {
    for (const blurb of [diff.blurb, diff.gomokuBlurb]) {
      assert.ok(blurb);
      assert.doesNotMatch(blurb, /手搜索|向前|几手|概率|机会|秒|成|%|\d/);
    }
  }
});

// ---------- 亲手确认 ----------

test("fines only hang until the player confirms, then the balance drops", () => {
  const account = openAccount("normal");
  const pending = hang([], [makeLine("steal", "normal"), makeLine("refuse", "normal")]);
  assert.equal(account.balance, 500);
  assert.equal(account.confirms, 0);

  const taken = pay(account, pending);
  assert.equal(taken, sumLines(pending));
  assert.equal(account.balance, 500 - 70);
  assert.equal(account.paid, 70);
  assert.equal(account.confirms, 1);
  assert.deepEqual(account.entries.map((entry) => entry.reason), ["走神罚金", "顶嘴加收"]);

  assert.equal(pay(account, []), 0);
  assert.equal(account.confirms, 1);
});

test("money has one exit in the game, and it sits behind the confirm button", () => {
  const game = read("src/game.js");
  assert.equal(game.match(/(?<![\w.])pay\(/g).length, 1);
  assert.doesNotMatch(game, /\.balance\s*-=|\.paid\s*\+=/);
  assert.ok(page.includes('id="btn-slip"') && page.includes('id="btn-slip-exit"'));
});

test("the confirm button humbles itself as the total grows", () => {
  const account = openAccount("normal");
  assert.equal(confirmLabel(account, 52), "确认划出 ¥52");
  pay(account, [makeLine("steal", "normal", { amount: 130 })]);
  assert.ok(["我活该 · 乖乖交出 ¥88", "闭嘴打钱 · ¥88"].includes(confirmLabel(account, 88)));
  pay(account, [makeLine("steal", "normal", { amount: 370 })]);
  const last = new Set([0, 1, 2].map((n) => confirmLabel({ ...account, confirms: n }, 200)));
  assert.deepEqual([...last], ["谢谢姐姐收走我的钱 · ¥200", "我是提款机 · 跪着交 ¥200", "连饭钱都交出去 · ¥200"]);
});

test("slips are paced: a few per game, never back to back for small change", () => {
  assert.equal(shouldAsk({ hostMoves: 5, lastAsk: 4, confirms: 0, pending: 1 }), false);
  assert.equal(shouldAsk({ hostMoves: 5, lastAsk: 1, confirms: 0, pending: 1 }), true);
  assert.equal(shouldAsk({ hostMoves: 5, lastAsk: 4, confirms: 0, pending: 4 }), true);
  assert.equal(shouldAsk({ hostMoves: 5, lastAsk: 1, confirms: 9, pending: 9 }), false);

  let confirms = 0;
  let lastAsk = 0;
  for (let hostMoves = 1; hostMoves <= 30; hostMoves += 1) {
    if (!shouldAsk({ hostMoves, lastAsk, confirms, pending: 9 })) continue;
    confirms += 1;
    lastAsk = hostMoves;
  }
  assert.ok(confirms + 1 >= 4 && confirms + 1 <= 8, `${confirms + 1} slips`);
  assert.equal(slipRoom(99), SLIP_CAP);
});

test("the same fine never piles up more than twice", () => {
  const refuse = makeLine("refuse", "normal");
  const flip = makeLine("flip", "normal");
  assert.equal(hang([], [refuse, refuse, refuse, refuse]).length, 2);
  assert.equal(hang([], [flip, flip, flip]).length, 3);
});

// ---------- 三档报价 ----------

test("the lowest quote is thrown back until a higher one is picked", () => {
  assert.deepEqual(QUOTE_TIERS, { small: [20, 52, 131], big: [30, 88, 200] });
  for (const diffId of TIERS) {
    for (const kind of QUOTE_KINDS) {
      const quote = makeQuote(kind, diffId);
      const base = QUOTE_TIERS[kind === "ruin" || kind === "forbid" ? "big" : "small"];
      assert.deepEqual(quote.tiers.map((tier) => tier.amount), base.map((n) => nice(n * STAKES[diffId].rate)));
      assert.equal(answerQuote(quote, 0), "rejected");
      assert.equal(quote.tiers[0].rejected, true);
      assert.equal(quoteAmount(quote), 0);
      assert.equal(answerQuote(quote, 0), "ignored");
      assert.equal(quote.refusals, 1);
      assert.equal(answerQuote(quote, 1), "accepted");
      assert.equal(quoteAmount(quote), quote.tiers[1].amount);
      assert.equal(answerQuote(quote, 2), "accepted");
      assert.equal(quoteAmount(quote), quote.tiers[2].amount);
    }
  }
  assert.ok(LINES.quoteReject.some((line) => line.includes("打发要饭的")));
});

// ---------- 余额与透支 ----------

test("the balance warns below 30%, empties at zero and goes negative", () => {
  const account = openAccount("normal");
  assert.deepEqual([accountState(account).percent, accountState(account).chill], [100, 0]);

  pay(account, [makeLine("steal", "normal", { amount: 360 })]);
  assert.equal(accountState(account).warning, true);
  assert.equal(accountState(account).chill, 2);

  pay(account, [makeLine("steal", "normal", { amount: 140 })]);
  let state = accountState(account);
  assert.deepEqual([state.percent, state.empty, state.overdrawn, state.warning], [0, true, false, false]);

  pay(account, [makeLine("follow", "normal", { amount: 120 })]);
  state = accountState(account);
  assert.equal(state.overdrawn, true);
  assert.equal(state.chill, 3);
  assert.equal(state.drained, 124);
  assert.equal(formatYuan(account.balance), "-¥120");
});

// ---------- 主动屈服 ----------

test("giving in is a real shortcut: cheaper than failing, and it is counted", () => {
  for (const diffId of TIERS) {
    assert.ok(priceOf("tapYield", diffId) < priceOf("tap", diffId));
    assert.ok(priceOf("pressYield", diffId) < priceOf("press", diffId));
    assert.ok(poolAmount(diffId, 3) < poolBurst(diffId, 3));
  }
  const account = openAccount("normal");
  pay(account, [makeLine("tapYield", "normal")], { yielded: true });
  pay(account, [makeLine("steal", "normal")]);
  assert.equal(account.balance, 500 - 66 - 52);
  assert.equal(account.yields, 1);
  assert.equal(account.confirms, 2);
});

test("every pressure event carries both a resist and a surrender button", () => {
  const pairs = { tap: ["btn-tap", "btn-tap-yield"], pool: ["btn-pool-stop", "btn-pool-yield"], special: ["btn-stop", "btn-special-yield"] };
  const game = read("src/game.js");
  for (const [layer, ids] of Object.entries(pairs)) {
    const from = page.indexOf(`id="${layer}"`);
    assert.ok(from > 0, layer);
    const block = page.slice(from, from + 1600);
    for (const id of ids) {
      assert.ok(block.includes(`id="${id}"`), id);
      assert.ok(game.includes(`"${id}"`), `${id} is wired`);
    }
  }
});

test("the collection pool starts at ¥50 and climbs ¥10 every tick", () => {
  for (const diffId of TIERS) {
    const steps = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((s) => poolAmount(diffId, s));
    for (let i = 1; i < steps.length; i += 1) assert.ok(steps[i] > steps[i - 1], `${diffId} ${i}`);
  }
  assert.ok(POOL_TICK >= 400 && POOL_TICK <= 500);
  assert.deepEqual([0, 1, 2, 10].map((n) => poolAmount("normal", (n * POOL_TICK) / 1000)), [50, 60, 70, 150]);
});

// ---------- 不平等条款 ----------

test("the clause doubles the flip fee whether or not she gets a yes", () => {
  const yes = signClause("normal", true);
  const no = signClause("normal", false);
  assert.deepEqual(yes, { times: 2, fine: null });
  assert.equal(no.times, 2);
  assert.deepEqual([no.fine.reason, no.fine.amount], ["顶嘴加收", 18]);
  const [once, twice] = [flipFee("normal", 8), flipFee("normal", 8, yes.times)];
  assert.deepEqual([once, twice], [nice(24), nice(48)]);
  assert.ok(twice / once >= 1.8 && twice / once <= 2.3, "double, give or take the rounding");
  assert.ok(flipFee("normal", 40, yes.times) <= 88, "one flip never costs more than ¥88");
  assert.equal(flipFee("normal", BIG_FLIP - 1), 0);
  assert.ok(flipFee("normal", BIG_FLIP) > 0);
  assert.ok(LINES.clauseNo.some((line) => line.includes("没在问你意见")));
});

// ---------- 终局与档案 ----------

test("winning is taxed too, and losing costs by the margin", () => {
  const line = (extra) => finalLine({ difficulty: "normal", ...extra });
  assert.deepEqual([line({ winner: "player" }).reason, line({ winner: "player" }).amount], ["胜利税", 188]);
  assert.equal(line({ winner: "draw" }).reason, "平局也收");
  const near = line({ winner: "host", margin: 4 });
  const far = line({ winner: "host", margin: 44 });
  const proxy = line({ winner: "host", margin: 44, proxy: true });
  assert.ok(near.amount >= 88 && far.amount <= 188);
  assert.ok(near.amount > 0 && far.amount > near.amount && proxy.amount > far.amount);
});

test("the clearing sheet adds up", () => {
  const account = openAccount("hard");
  pay(account, [makeLine("entry", "hard")]);
  pay(account, [makeLine("steal", "hard"), makeLine("steal", "hard")]);
  pay(account, [makeLine("poolYield", "hard", { amount: 800 })], { yielded: true });
  const sheet = buildClearing(account);
  assert.equal(sheet.opening - sheet.paid, sheet.closing);
  assert.equal(sheet.rows.reduce((sum, row) => sum + row.amount, 0), sheet.paid);
  assert.equal(sheet.rows.find((row) => row.reason === "走神罚金").count, 2);
  assert.deepEqual([sheet.overdrawn, sheet.empty, sheet.yields, sheet.confirms], [true, true, 1, 3]);
});

test("the file label drops exactly on its thresholds", () => {
  assert.deepEqual(
    RANKS.map((rank) => rank.name),
    ["路人", "备用钱包", "随手提款机", "自动报销器", "无名账单", "编号 #007"],
  );
  RANKS.forEach((rank, index) => {
    assert.equal(rankFor(rank.need).rank.name, rank.name);
    if (index) assert.equal(rankFor(rank.need - 1).rank.name, RANKS[index - 1].name);
  });
  assert.equal(rankFor(RANKS.at(-1).need * 9).next, null);
});

test("charges scale with the stake and always carry a reason", () => {
  for (const [kind, charge] of Object.entries(CHARGES)) {
    assert.ok(charge.reason, kind);
    const prices = TIERS.map((diffId) => priceOf(kind, diffId));
    prices.forEach((price, i) => {
      assert.ok(Number.isInteger(price) && price > 0, kind);
      if (i) assert.ok(price > prices[i - 1], kind);
    });
  }
});

// ---------- 台词 ----------

const BLACKLIST = [
  "谁包的", "谁的？", "骗你的", "就一点", "有点丢人", "谁惯的", "两半都你付", "嗯，有", "嗯，聪明",
  "包厢", "黑皮诺", "尼格罗尼", "香槟", "爵士乐队", "服务生", "前台", "保安", "桌布", "清洁费", "肩颈按摩",
  "耳环保养", "珍珠耳钉", "续杯", "理智余额不足", "赠您空气", "抽中了", "老熟客", "尊贵的客人", "不问价的那位",
  "记得住脸的", "刚进门的", "压惊酒", "赔罪花束",
  "没脸红", "灯太热", "真疼我", "好凶", "鞋都脱了", "真喜欢我", "比较可爱", "不忍心",
  "杂鱼", "求你了嘛", "脑子进水", "尾巴收好", "好孩子", "献上", "姓绛", "裁定", "蜜色", "发甜",
  "整盘都黄", "压住绯红", "绯红侵蚀", "虚拟点数",
  "脱了一只手套", "她不笑了", "贡奴", "献一局", "没有真实收付",
];

test("the full blacklist excludes only the age gate and three approved photo-cleaning strings", () => {
  assert.ok(gate.includes("虚拟点数"));
  const banned = new RegExp(BLACKLIST.join("|"), "g");
  const sources = readdirSync(new URL("../src/", import.meta.url), { recursive: true })
    .filter((file) => file.endsWith(".js"))
    .map((file) => `src/${file}`);
  const texts = [["index.html", page.replace(gate, "")], ...[...sources, "styles.css"].map((file) => [file, read(file)])];
  for (const [file, text] of texts) {
    // 定稿相纸暗雷的三个字段，原有棋局及其他文案仍禁用此词。
    const checked = file === "src/phase2-copy.js" ? text
      .replace('"title": "涂层弄脏 · 清洁费"', "")
      .replace('"text": "手汗把相纸蹭脏了。交 ¥48 清洁费。"', "")
      .replace('"reason": "刮刮乐暗雷 · 相纸清洁费"', "") : text;
    assert.deepEqual(checked.match(banned) ?? [], [], file);
  }
});

test("no real payment wording, links or endpoints", () => {
  const blob = [page, ...["dialogue", "bill", "game"].map((name) => read(`src/${name}.js`))].join("\n");
  assert.deepEqual(blob.match(/收款码|二维码|支付宝|微信|日元|人民币|柚子|ゆず|https?:\/\/(?!www\.w3\.org)/g) ?? [], []);
});

test("her lines stay short and cold", () => {
  const lines = Object.values(LINES).flat(2).filter((line) => typeof line === "string");
  const length = (line) => [...line.replace(/\{\w+\}/g, "¥800")].length;
  const inRange = lines.filter((line) => length(line) >= 6 && length(line) <= 24);
  assert.ok(lines.length > 100);
  assert.ok(inRange.length / lines.length >= 0.65, `${inRange.length}/${lines.length}`);
  assert.deepEqual(lines.filter((line) => length(line) > 50), []);
  assert.deepEqual([...lines, ...HOWTO.map(([, text]) => text)].filter((line) => /[♡～~]|[^。]哦|(?<!干)嘛|呀|啦/.test(line)), []);
  assert.equal(new Set(lines).size, lines.length);
});
