import test from "node:test";
import assert from "node:assert/strict";
import { BONUS_AT, NEED_PLEDGE, ORDERS, createOrderPledge, ordersFor, progressOf, rewardAt } from "../src/reimburse.js";
import * as rush from "../src/games/rush.js";
import * as mind from "../src/games/mindgame.js";
import * as mono from "../src/games/monopoly.js";

/** 固定种子的随机数，跑出来次次一样。 */
function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

// ---------- 报销大厅 ----------

test("eight orders a day at the agreed prices, same order all day", () => {
  assert.deepEqual(ORDERS.map(({ reason, amount }) => `${reason} ${amount}`).sort(), [
    "早八冰美式加可颂 48", "刚做完的猫眼美甲 128", "中午日料单人餐 188", "打车专车费 66",
    "逛街顺手看中的口红 218", "护肤品补单尾款 168", "看中的黑丝高跟 298", "外卖夜宵加甜品 58",
  ].sort());
  const today = ordersFor("2027-01-02");
  assert.deepEqual(ordersFor("2027-01-02"), today);
  assert.deepEqual(new Set(today.map(({ id }) => id)), new Set(ORDERS.map(({ id }) => id)));
  const shapes = new Set(Array.from({ length: 9 }, (_, i) => ordersFor(`2027-01-0${i + 1}`).map(({ id }) => id).join()));
  assert.ok(shapes.size > 1);
  assert.equal(new Set(ORDERS.map(({ reply }) => reply)).size, 8);
});

test("orders from ¥150 up need a pledge, and three or all eight earn a reward", () => {
  const draw = createOrderPledge(seeded(3));
  assert.equal(draw(NEED_PLEDGE - 1), null);
  const pledges = Array.from({ length: 12 }, () => draw(NEED_PLEDGE));
  assert.ok(pledges.every(({ text }) => text));
  for (const { text } of pledges.filter(({ typed }) => typed)) assert.ok([...text].length >= 4 && [...text].length <= 6, text);
  assert.equal(new Set(pledges.map(({ typed }) => Boolean(typed))).size, 2);
  assert.ok(rewardAt(BONUS_AT) && rewardAt(8));
  assert.deepEqual([1, 2, 4, 7].map(rewardAt), [null, null, null, null]);
  const done = progressOf(ORDERS.slice(0, 3).map(({ id }) => id));
  assert.deepEqual([done.count, done.left], [3, 5]);
});

// ---------- RUSH ----------

/** 推时间直到刷出指令。 */
function spawn(game, kind) {
  for (let i = 0; i < 4000; i += 1) {
    const order = game.tick(50).find(({ type }) => type === "spawn")?.order;
    if (order && order.kind === kind) return order;
    if (order) {
      if (order.kind === "buy") game.buy();
      if (order.kind === "type") game.submit(order.text);
      if (order.kind === "hold") while (game.state.order) game.tick(50);
    }
    if (game.state.phase !== "running") break;
  }
  return null;
}
const find = (kind, mode = "normal") => {
  for (let seed = 1; seed < 40; seed += 1) {
    const game = rush.createRush({ mode, rng: seeded(seed) });
    const order = spawn(game, kind);
    if (order) return { game, order };
  }
  throw new Error(`no ${kind}`);
};

test("RUSH holds for 3s, bills for 4s, words for 5s, at the agreed prices", () => {
  const { hold, buy, type } = rush.ORDERS;
  assert.deepEqual([rush.RUSH_MS, hold.ms, buy.ms, type.ms], [60000, 3000, 4000, 5000]);
  assert.deepEqual([hold.miss, buy.base, buy.miss, rush.ENDURE_FEE], [48, 38, 76, 52]);
  for (const word of rush.WORDS) assert.ok([...word].length >= 4 && [...word].length <= 5, word);
});

test("RUSH: not tapping the bait is free, tapping costs ¥48 and pulls her closer", () => {
  const calm = find("hold");
  let result;
  while (!result) result = calm.game.tick(100).find(({ type }) => type === "resolve");
  assert.deepEqual([result.result, result.amount, calm.game.state.misses], ["held", 0, 0]);
  const weak = find("hold");
  const tapped = weak.game.tap();
  assert.deepEqual([tapped.result, tapped.amount, tapped.misses], ["tapped", 48, 1]);
  assert.ok(rush.zoomOf(1) > rush.zoomOf(0));
  assert.equal(rush.zoomOf(rush.ZOOM.max), rush.zoomOf(rush.ZOOM.max + 5));
});

test("RUSH: bills and words double when late, and the right word is free", () => {
  const buy = find("buy");
  assert.equal(buy.game.buy().amount, 38);
  const lateBuy = find("buy");
  let late;
  while (!late) late = lateBuy.game.tick(100).find(({ type }) => type === "resolve");
  assert.deepEqual([late.result, late.amount, late.misses], ["late", 76, 1]);
  const type = find("type");
  assert.equal(type.game.submit("不对"), null);
  const ok = type.game.submit(type.order.text);
  assert.deepEqual([ok.result, ok.amount, ok.misses], ["typed", 0, 0]);
  const lateType = find("type");
  late = null;
  while (!late) late = lateType.game.tick(100).find(({ type: kind }) => kind === "resolve");
  assert.deepEqual([late.result, late.amount], ["late", 76]);
});

test("RUSH: every order can be skipped for double, high pressure doubles again", () => {
  for (const [kind, amount] of [["hold", 96], ["buy", 76], ["type", 76]]) {
    const { game } = find(kind);
    const skipped = game.skip();
    assert.deepEqual([skipped.result, skipped.amount, game.state.order], ["skip", amount, null], kind);
    assert.equal(find(kind, "high").game.skip().amount, amount * 2);
  }
});

test("RUSH: orders arrive every 4–6s and a clean minute still costs ¥52, once", () => {
  for (let seed = 1; seed <= 20; seed += 1) {
    const game = rush.createRush({ mode: "normal", rng: seeded(seed) });
    const spawns = [];
    let time = 0;
    let end = null;
    while (!end && time < 70000) {
      time += 50;
      for (const event of game.tick(50)) {
        if (event.type === "spawn") {
          spawns.push(time);
          if (event.order.kind === "buy") game.buy();
          if (event.order.kind === "type") game.submit(event.order.text);
        }
        if (event.type === "end") end = event;
      }
    }
    assert.ok(time >= 60000 && time <= 60100, String(time));
    spawns.slice(1).forEach((at, i) => assert.ok(at - spawns[i] >= 3700 && at - spawns[i] <= 6100, `${seed}: ${at - spawns[i]}`));
    assert.equal(game.state.misses, 0);
    assert.equal(game.state.phase, "fee");
    assert.equal(game.settle().amount, 52);
    assert.equal(game.settle(), null);
  }
});

// ---------- 猜心 ----------

test("the question bank has at least 12 questions and both sides end up costing", () => {
  assert.ok(mind.QUESTIONS.length >= 12);
  assert.equal(new Set(mind.QUESTIONS.map(({ ask }) => ask)).size, mind.QUESTIONS.length);
  for (const { id, options } of mind.QUESTIONS) {
    assert.equal(options.length, 2, id);
    // 唯一当场不收钱的是赌一把，账挪到下一轮翻倍收。
    for (const option of options) assert.ok((option.amount > 0 && option.reason) || option.carry, id);
    for (const option of options) assert.ok(option.line && option.label, id);
  }
});

test("each game draws five different questions and the gamble is never last", () => {
  for (let seed = 1; seed <= 200; seed += 1) {
    const questions = mind.drawQuestions(seeded(seed));
    assert.equal(questions.length, mind.ROUNDS);
    assert.equal(new Set(questions.map(({ id }) => id)).size, 5);
    assert.notEqual(questions[4].id, "gamble");
  }
});

test("five rounds always end at 0/5 whatever the player picks", () => {
  for (let seed = 1; seed <= 60; seed += 1) {
    const rng = seeded(seed);
    const game = mind.createMindgame({ rng });
    let paid = 0;
    let last;
    for (let i = 0; i < 5; i += 1) {
      assert.equal(game.settle(), null);
      assert.ok(game.choose(rng() < 0.5 ? 0 : 1));
      assert.equal(game.choose(0), null);
      last = game.settle();
      paid += last.amount;
    }
    assert.equal(last.done, true);
    assert.deepEqual([game.state.phase, game.state.right, game.state.paid], ["done", 0, paid]);
  }
});

test("gambling doubles the next round only, and ¥88 buys two words", () => {
  for (let seed = 1; ; seed += 1) {
    assert.ok(seed < 500);
    const game = mind.createMindgame({ rng: seeded(seed) });
    const at = game.state.questions.findIndex(({ id }) => id === "gamble");
    if (at < 0 || at > 2) continue;
    for (let i = 0; i < at; i += 1) { game.choose(0); game.settle(); }
    const side = game.question.options.findIndex(({ carry }) => carry);
    game.choose(side);
    game.settle();
    const base = game.question.options[0].amount;
    const doubled = game.choose(0);
    assert.deepEqual([doubled.doubled, doubled.amount], [true, base * 2]);
    assert.match(game.settle().reason, /双倍/);
    assert.equal(game.choose(0).doubled, false);
    break;
  }
  const praise = mind.QUESTIONS.find(({ id }) => id === "praise").options.find(({ amount }) => amount === 88);
  assert.equal(praise.after, "真乖。");
});

// ---------- 大富翁 ----------

/** 骰子点数随手指定的一局。 */
function table() {
  const dice = { next: 1 };
  const game = mono.createMonopoly({ rng: () => (dice.next - 0.5) / 6 });
  return { game, roll: (n) => { dice.next = n; return game.roll(); } };
}

test("sixteen cells sit on the outer ring of a 5×5 grid, no gaps, no overlap", () => {
  const spots = mono.BOARD.map((_, i) => mono.cellPlace(i));
  assert.equal(mono.SIZE, 16);
  assert.equal(new Set(spots.map(({ row, col }) => `${row}-${col}`)).size, 16);
  spots.forEach(({ row, col }, i) => {
    assert.ok([1, 5].includes(row) || [1, 5].includes(col));
    const next = spots[(i + 1) % 16];
    assert.equal(Math.abs(next.row - row) + Math.abs(next.col - col), 1, String(i));
  });
  assert.deepEqual(new Set(mono.BOARD), new Set(["start", "bill", "boost", "call", "back", "type", "bonus"]));
});

test("a roll costs ¥18 and walks one cell at a time", () => {
  const { game, roll } = table();
  const move = roll(3);
  assert.equal(move.charge.amount, 18);
  assert.deepEqual(move.path, [1, 2, 3]);
  assert.equal(game.roll(), null);
});

test("bill: pay it, or refuse for double and go back two", () => {
  const pay = table();
  const { event } = pay.roll(1);
  assert.equal(pay.game.act("pay").charge.amount, event.amount);
  const refuse = table();
  refuse.roll(3); refuse.game.act("pay");
  const bill = refuse.roll(2).event;
  assert.equal(bill.kind, "bill");
  const result = refuse.game.act("refuse");
  assert.deepEqual([result.charge.amount, result.at], [bill.amount * 2, 3]);
  const near = table();
  near.roll(1);
  assert.equal(near.game.act("refuse").at, 0);
});

test("call: 8 seconds to pay, then it costs more", () => {
  const quick = table();
  quick.roll(3);
  assert.equal(quick.game.tick(7900), null);
  assert.equal(quick.game.act("pay").charge.amount, 58);
  const slow = table();
  slow.roll(3);
  const late = slow.game.tick(8000);
  assert.deepEqual([late.result, late.charge.amount], ["late", 88]);
  assert.equal(slow.game.tick(8000), null);
});

test("type, bonus, back and boost cells", () => {
  const { game, roll } = table();
  assert.equal(roll(2).event.kind, "bonus");
  assert.equal(game.act("pay").charge.amount, 28);
  const typing = roll(2).event;
  assert.equal([...typing.text].length, 4);
  assert.equal(game.act("type", "不是"), null);
  assert.equal(game.act("type", typing.text).charge, null);
  assert.equal(roll(4).event.kind, "back");
  const home = game.act("pay");
  assert.deepEqual([home.charge.amount, home.at], [38, 0]);
  assert.equal(roll(6).event.kind, "boost");
  game.act("ok");
  assert.equal(game.state.rate, 1.5);
  assert.equal(roll(3).event.amount, 87);
});

test("the game ends on a full lap, on ten steps, or when the player leaves", () => {
  const lap = table();
  for (const [dice, action] of [[6, "ok"], [6, "skip"]]) { lap.roll(dice); lap.game.act(action); }
  const last = lap.roll(6);
  assert.deepEqual([last.done, last.path, lap.game.state.over], [true, [13, 14, 15, 0], "lap"]);
  const steps = table();
  for (let i = 0; i < 10; i += 1) { steps.roll(1); steps.game.act("refuse"); }
  assert.deepEqual([steps.game.state.phase, steps.game.state.over, steps.game.roll()], ["done", "steps", null]);
  const quit = table();
  quit.roll(1);
  quit.game.quit();
  assert.deepEqual([quit.game.state.over, quit.game.state.paid], ["quit", 18]);
});

test("random monopoly games always finish and their sums add up", () => {
  for (let seed = 1; seed <= 300; seed += 1) {
    const rng = seeded(seed);
    const game = mono.createMonopoly({ rng });
    let sum = 0;
    for (let guard = 0; game.state.phase !== "done"; guard += 1) {
      assert.ok(guard < 11);
      const move = game.roll();
      sum += move.charge.amount;
      if (move.done) break;
      const action = { bill: rng() < 0.5 ? "pay" : "refuse", call: "late", type: "skip", back: "pay", bonus: "pay", boost: "ok" }[move.event.kind];
      sum += game.act(action).charge?.amount ?? 0;
    }
    assert.equal(game.state.paid, sum);
    assert.ok(mono.monoVerdict(sum));
  }
});
