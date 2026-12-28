import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CHARGES,
  PLEDGES,
  RANKS,
  STAKES,
  allInAmount,
  answerQuote,
  buildClearing,
  canConfirm,
  finalLine,
  makeLine,
  makePledge,
  makeQuote,
  markDeath,
  migrateTotal,
  nearBottom,
  nice,
  openAccount,
  pay,
  poolAmount,
  priceOf,
  sumLines,
} from "../src/bill.js";
import { FLASH_POOLS, HOWTO, LINES, howtoFor } from "../src/dialogue.js";
import { FLASHES, createFlash } from "../src/stage.js";

const TIERS = Object.keys(STAKES);
const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const page = read("index.html");

// ---------- 金额范围 ----------

test("normal prices stay between ¥18 and ¥200", () => {
  for (const kind of Object.keys(CHARGES)) {
    const price = priceOf(kind, "normal");
    assert.ok(price >= 18 && price <= 200, `${kind} ${price}`);
    assert.equal(price, nice(price), `${kind} is a number people actually pay`);
  }
  assert.deepEqual(["entry", "first"].map((kind) => priceOf(kind, "normal")), [28, 52]);
});

test("nothing anywhere is priced at the old ¥10,000 scale", () => {
  for (const diff of TIERS) {
    for (const kind of Object.keys(CHARGES)) assert.ok(priceOf(kind, diff) < 1000, `${kind} ${diff}`);
    assert.ok(poolAmount(diff, 10) < 2000, diff);
  }
  const words = [page, ...Object.values(LINES).flat(2).filter((line) => typeof line === "string")].join("\n");
  assert.doesNotMatch(words, /¥\s?\d{2,},\d{3}|¥\s?\d{5,}|[一二三四五六七八九两]万/);
});

test("the file thresholds are the new ones and old totals are scaled down once", () => {
  assert.deepEqual(RANKS.map((rank) => rank.need), [0, 200, 600, 1500, 3500, 8000]);
  assert.deepEqual([migrateTotal(10000), migrateTotal("30000"), migrateTotal(null), migrateTotal("x")], [500, 1500, 0, 0]);
});

// ---------- 勾选门禁 ----------

test("an unchecked pledge blocks the payment, a checked one lets it through once", () => {
  const account = openAccount("normal");
  const lines = [makeLine("death", "normal")];
  const pledge = makePledge(account, lines);
  const press = () => (canConfirm(pledge) ? pay(account, lines) : 0);

  assert.equal(pledge.checked, false);
  assert.equal(press(), 0);
  assert.deepEqual([account.balance, account.confirms], [500, 0]);
  pledge.checked = true;
  assert.equal(press(), 88);
  assert.deepEqual([account.balance, account.confirms], [412, 1]);
});

test("the pledge shows up on big, humiliating and thrown-back slips only", () => {
  const account = openAccount("normal");
  assert.equal(makePledge(account, [makeLine("entry", "normal")]), null);
  assert.equal(canConfirm(null), true);
  for (const kind of ["death", "gift", "allin", "winTax", "ruin", "forbid"]) {
    for (const diff of TIERS) assert.ok(makePledge(openAccount(diff), [makeLine(kind, diff)]), `${kind} ${diff}`);
  }
  assert.ok(makePledge(account, [makeLine("entry", "normal")], { afterReject: true }));
  assert.ok(makePledge(account, [makeLine("steal", "normal", { amount: 200 })]));
  assert.equal(makePledge(account, [makeLine("winTax", "normal")]).text, PLEDGES.unworthy);
});

test("the game asks the gate before paying, and the page starts locked", () => {
  assert.match(read("src/game.js"), /canConfirm\(/);
  for (const id of ["slip-check", "quote-check"]) {
    const tag = page.match(new RegExp(`<[^>]*id="${id}"[^>]*>`))?.[0] ?? "";
    assert.ok(tag, id);
    assert.doesNotMatch(tag, /\schecked(?=[\s>])|aria-checked="true"/);
  }
});

// ---------- 送死 ----------

test("deaths are counted on their own and land on the clearing sheet", () => {
  const account = openAccount("normal");
  assert.equal(markDeath(account), 1);
  pay(account, [makeLine("death", "normal")]);
  markDeath(account);
  pay(account, [makeLine("gift", "normal")]);
  const sheet = buildClearing(account);
  assert.deepEqual([sheet.deaths, sheet.confirms, sheet.paid], [2, 2, 154]);
  assert.match(page, /亲手送死/);
  assert.match(page, /id="clear-deaths"/);
});

test("the last-money offer opens below a quarter and takes whatever is left", () => {
  const account = openAccount("normal");
  pay(account, [makeLine("steal", "normal", { amount: 375 })]);
  assert.equal(nearBottom(account), false);
  pay(account, [makeLine("steal", "normal", { amount: 1 })]);
  assert.equal(nearBottom(account), true);
  assert.equal(allInAmount(account, "normal"), 124);
  pay(account, [makeLine("allin", "normal", { amount: 124 })]);
  assert.equal(account.balance, 0);
  assert.equal(allInAmount(account, "normal"), 88, "an empty account signs for it instead");
  assert.equal(priceOf("death", "normal", 2), nice(176));
});

test("a normal game drains the account to the floor or below, not to a crater", () => {
  const play = (kinds, final) => {
    const account = openAccount("normal");
    pay(account, [makeLine("entry", "normal")]);
    for (const kind of kinds) pay(account, [makeLine(kind, "normal")]);
    pay(account, [finalLine({ difficulty: "normal", ...final })]);
    return account.balance;
  };
  const light = play(["steal", "ruin", "refuse", "steal", "fake"], { winner: "host", margin: 20 });
  const heavy = play(["first", "ruin", "death", "gift", "tap", "press", "ruin"], { winner: "player" });
  assert.ok(light <= 200, `${light}`);
  assert.ok(heavy < 0 && heavy >= -600, `${heavy}`);
});

test("a thrown-back quote never charges for the rejected tier", () => {
  const quote = makeQuote("ruin", "normal");
  assert.deepEqual(quote.tiers.map((tier) => tier.amount), [30, 88, 200]);
  assert.equal(answerQuote(quote, 0), "rejected");
  answerQuote(quote, 1);
  assert.equal(sumLines([makeLine("ruin", "normal", { amount: quote.tiers[quote.chosen].amount })]), 88);
});

// ---------- 突脸状态机 ----------

function rig() {
  const log = [];
  const timers = new Map();
  let id = 0;
  const flash = createFlash({
    enter: (spec) => log.push(`+${spec.name}`),
    leave: () => log.push("-"),
    later: (fn, ms) => {
      id += 1;
      timers.set(id, { fn, ms });
      return id;
    },
    cancel: (key) => timers.delete(key),
  });
  const expire = () => {
    const [[key, timer]] = timers;
    timers.delete(key);
    timer.fn();
    return timer.ms;
  };
  return { flash, log, timers, expire };
}

test("a flash comes, times out by itself and lets the next step run", async () => {
  const { flash, log, expire } = rig();
  assert.equal(flash.hit("steal"), true);
  assert.deepEqual([flash.state, flash.name], ["flash", "steal"]);
  let idle = false;
  const waiting = flash.idle().then(() => (idle = true));
  assert.equal(flash.release(), false, "a flash cannot be clicked away");
  await Promise.resolve();
  assert.equal(idle, false);
  assert.equal(expire(), FLASHES.steal.ms);
  await waiting;
  assert.equal(flash.state, "idle");
  assert.deepEqual(log, ["+steal", "-"]);
});

test("a heavier flash replaces a lighter one, the reverse is dropped, never two at once", () => {
  const { flash, log, timers } = rig();
  flash.hit("steal");
  assert.equal(flash.hit("fake"), false);
  assert.equal(flash.hit("death"), true);
  assert.equal(timers.size, 1, "the old timer is gone");
  assert.equal(flash.hit("reject"), false);
  assert.deepEqual(log, ["+steal", "+death"]);
  assert.deepEqual(flash.counts, { steal: 1, death: 1 });
});

test("the lockdown close-up stays until the player answers it", () => {
  const { flash, timers } = rig();
  flash.hit("steal");
  assert.equal(flash.hit("final"), true);
  assert.equal(flash.state, "lock");
  assert.equal(timers.size, 0);
  assert.equal(flash.hit("death"), false);
  assert.equal(flash.release(), true);
  assert.equal(flash.state, "idle");
  assert.equal(flash.release(), false);
  assert.throws(() => flash.hit("nope"));
});

test("every flash is short, wired to real art and to a pool of short shouts", () => {
  const required = ["steal", "smear", "reject", "death", "gift", "warn", "empty", "allin", "final", "call", "key"];
  // 这两句是任务单里钉死的原话，只有一句；退路那句长，得停久一点让人读完。
  const fixed = { call: "敢不接电话？", key: "连退路都亲手交给我了。从这一步起，你没有反悔的资格。" };
  const game = read("src/game.js");
  for (const name of required) assert.ok(FLASHES[name], name);
  for (const [name, spec] of Object.entries(FLASHES)) {
    if (!spec.lock) assert.ok(spec.ms >= 750 && spec.ms <= (name === "key" ? 3000 : 1100), name);
    assert.ok(["idle", "tease", "caught", "win"].includes(spec.art), name);
    if (fixed[name]) assert.deepEqual(LINES[spec.pool], [fixed[name]]);
    else assert.ok(LINES[spec.pool]?.length >= 2, name);
    assert.ok(game.includes(`"${name}"`), `${name} is triggered somewhere`);
  }
  for (const pool of FLASH_POOLS) {
    for (const line of LINES[pool]) assert.ok([...line].length >= 3 && [...line].length <= 10, line);
  }
});

// ---------- 双模式 ----------

test("the page carries both modes, gomoku first, and the permanent gift button", () => {
  assert.deepEqual([...page.matchAll(/data-mode="(\w+)"/g)].map((m) => m[1]), ["gomoku", "othello"]);
  assert.match(page, /五子棋/);
  assert.match(page, /黑白棋/);
  assert.match(page, /送她一子/);
  for (const id of ["btn-first-buy", "btn-first-yield", "btn-allin-yes", "btn-allin-no"]) {
    assert.ok(page.includes(`id="${id}"`), id);
  }
});

test("each mode gets its own rules", () => {
  const titles = (mode) => howtoFor(mode).map(([title]) => title);
  assert.notDeepEqual(howtoFor("gomoku"), howtoFor("othello"));
  assert.ok(titles("gomoku").includes("先手"));
  assert.ok(!titles("othello").includes("先手"));
  assert.ok(HOWTO.every(([title, text]) => title && text));
});

test("the lines the brief spelled out are all in the pools", () => {
  const lines = Object.values(LINES).flat(2).join("\n");
  for (const part of ["打发要饭的", "规矩是给你定的，不是给我的。", "自己把脖子伸过来", "嫌输得不够惨", "连明天的饭钱都敢往里送", "看着它变黑", "别堵"]) {
    assert.ok(lines.includes(part), part);
  }
});
