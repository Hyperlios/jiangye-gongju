import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import {
  CHECKIN, DEBT, DEBT_PHRASES, ECONOMY_KEY, JOBS, LEDGER_CAP, START_BALANCE, WORK_PHRASES,
  checkinPay, createEconomy, dayKey, debtOwed,
} from "../src/economy.js";
import { GALLERY, earnedBy, galleryItem, nextUnlock } from "../src/gallery.js";
import { createApi, localBoard, snapshot } from "../src/api.js";

function memory(seed = {}) {
  const data = new Map(Object.entries(seed));
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, String(value)) };
}

/** 一个能手动拨日期的账户。 */
function setup(seed) {
  const clock = { at: new Date(2027, 0, 2, 12) };
  const storage = memory(seed);
  const open = () => createEconomy({ storage, now: () => new Date(clock.at) });
  return { clock, storage, open, eco: open(), nextDay: (days = 1) => clock.at.setDate(clock.at.getDate() + days) };
}

test("a new account starts with ¥500 and nothing handed over", () => {
  const { eco } = setup();
  assert.equal(START_BALANCE, 500);
  assert.equal(eco.balance, 500);
  const { debt, totalTribute, todayTribute, checkinStreak, ledger } = eco.state;
  assert.deepEqual([debt, totalTribute, todayTribute, checkinStreak, ledger.length], [0, 0, 0, 0, 0]);
  assert.ok(eco.state.profileRank);
});

test("a charge moves balance, totals, ledger and the event in one go", () => {
  const { eco } = setup();
  const seen = [];
  const off = eco.on((event) => seen.push(event));
  eco.charge({ amount: 48, reason: "早八冰美式加可颂", source: "reimburse" });
  off();
  eco.charge({ amount: 2, reason: "听不见", source: "hall" });
  assert.equal(seen.length, 1);
  assert.equal(seen[0].type, "charge");
  assert.equal(seen[0].amount, 48);
  const state = eco.state;
  assert.deepEqual([state.balance, state.totalTribute, state.todayTribute], [450, 50, 50]);
  assert.equal(state.ledger[1].reason, "早八冰美式加可颂");
  assert.equal(state.ledger[1].source, "reimburse");
  assert.equal(Math.abs(state.ledger[1].amount), 48);
});

test("bad amounts never move money", () => {
  const { eco } = setup();
  for (const amount of [0, -5, NaN, undefined, "x"]) eco.charge({ amount, reason: "坏数据" });
  assert.equal(eco.balance, 500);
  assert.equal(eco.state.totalTribute, 0);
});

test("hall charges may overdraw, board game charges stop the wallet at zero", () => {
  const hall = setup().eco;
  hall.charge({ amount: 600, reason: "透支" });
  assert.equal(hall.balance, -100);
  const board = setup().eco;
  board.charge({ amount: 620, reason: "棋局", source: "gomoku", overdraft: false });
  assert.equal(board.balance, 0);
  assert.equal(board.state.totalTribute, 620);
  board.charge({ amount: 30, reason: "棋局", source: "gomoku", overdraft: false });
  assert.equal(board.balance, 0);
});

test("the ledger keeps the newest 30 and everything survives a reload", () => {
  const { eco, open } = setup();
  for (let i = 1; i <= 35; i += 1) eco.charge({ amount: 1, reason: `第 ${i} 笔` });
  const again = open();
  assert.equal(LEDGER_CAP, 30);
  assert.equal(again.state.ledger.length, 30);
  assert.equal(again.state.ledger[0].reason, "第 35 笔");
  assert.deepEqual(again.state, eco.state);
});

test("broken storage falls back to a fresh account", () => {
  assert.equal(setup({ [ECONOMY_KEY]: "{oops" }).eco.balance, 500);
  const refuse = { getItem() { throw new Error("no"); }, setItem() { throw new Error("no"); } };
  const eco = createEconomy({ storage: refuse, now: () => new Date() });
  eco.charge({ amount: 10, reason: "存不进去也照扣" });
  assert.equal(eco.balance, 490);
});

test("check-in pays once a day, climbs to ¥150 and resets after a gap", () => {
  const { eco, nextDay } = setup();
  assert.equal(checkinPay(1), 60);
  assert.equal(checkinPay(99), CHECKIN.cap);
  const pays = [];
  for (let i = 0; i < 9; i += 1) {
    pays.push(eco.checkin().amount);
    assert.equal(eco.checkin(), null);
    assert.equal(eco.canCheckin(), false);
    nextDay();
  }
  assert.deepEqual(pays, [60, 75, 90, 105, 120, 135, 150, 150, 150]);
  nextDay();
  assert.deepEqual(eco.checkin(), { amount: 60, streak: 1 });
  assert.equal(eco.state.totalTribute, 0);
});

test("a new day clears today's numbers but not the totals", () => {
  const { eco, nextDay } = setup();
  eco.reimburse({ id: "coffee", reason: "早八冰美式加可颂", amount: 48 });
  nextDay();
  const state = eco.state;
  assert.deepEqual([state.todayTribute, state.totalTribute, state.reimbursedToday.length], [0, 48, 0]);
  assert.equal(state.day, dayKey(new Date(2027, 0, 3)));
});

test("the two jobs take turns and pay ¥68 and ¥48", () => {
  const { eco } = setup();
  assert.deepEqual(JOBS.map(({ id, pay }) => [id, pay]), [["type", 68], ["click", 48]]);
  assert.equal(JOBS[0].rounds, 2);
  assert.equal(JOBS[1].taps, 25);
  const first = eco.nextJob();
  const id = first.id ?? first;
  const other = id === "type" ? "click" : "type";
  assert.equal(eco.finishJob(other), 0);
  const total = eco.finishJob(id) + eco.finishJob(other);
  assert.equal(total, 116);
  assert.equal(eco.balance, 616);
  assert.equal(new Set(WORK_PHRASES).size, WORK_PHRASES.length);
});

test("a debt needs the exact phrase, adds 20% and is repaid by hand", () => {
  const { eco } = setup();
  assert.deepEqual(DEBT.principals, [300, 500, 1000]);
  assert.deepEqual(DEBT.principals.map(debtOwed), [360, 600, 1200]);
  for (const phrase of DEBT_PHRASES) assert.ok([...phrase].length >= 4 && [...phrase].length <= 6, phrase);
  const [phrase] = DEBT_PHRASES;
  assert.equal(eco.signDebt(300, phrase, "不签"), null);
  assert.equal(eco.signDebt(400, phrase, phrase), null);
  assert.equal(eco.signDebt(300, "随便写", "随便写"), null);
  assert.equal(eco.balance, 500);
  assert.deepEqual(eco.signDebt(300, phrase, phrase), { principal: 300, owed: 360, debt: 360 });
  eco.signDebt(500, phrase, phrase);
  assert.deepEqual([eco.balance, eco.state.debt], [1300, 960]);
  assert.equal(eco.repay(200), 200);
  assert.deepEqual([eco.balance, eco.state.debt, eco.state.totalTribute], [1100, 760, 0]);
  assert.equal(eco.repay(9999), 760);
  assert.deepEqual([eco.balance, eco.state.debt], [340, 0]);
  assert.equal(eco.repay(10), 0);
});

test("the album lights up by total and can be bought outright", () => {
  assert.equal(GALLERY.length, 11);
  assert.equal(GALLERY.filter(({ src }) => src.startsWith("assets/gallery/")).length, 8);
  for (const item of GALLERY) {
    assert.ok(existsSync(new URL(`../${item.src}`, import.meta.url)), item.src);
    assert.ok(item.monologue.length >= 2, item.id);
    assert.equal(Boolean(item.locked), item.need > 0, `${item.id} 没点亮时要有一句挡人的话`);
  }
  const ladder = GALLERY.map(({ need }) => need);
  assert.deepEqual(ladder, [...ladder].sort((a, b) => a - b), "按门槛从低到高排");
  for (const item of GALLERY) assert.ok(item.price < item.need || item.need === 0, item.id);
  assert.deepEqual([...new Set(GALLERY.map(({ need }) => need))], [0, 200, 500, 800, 1000, 1500, 2000, 3500, 5000, 8000]);
  assert.deepEqual(earnedBy(199), ["heels", "idle"]);
  assert.equal(earnedBy(3500).length, 9);
  assert.equal(earnedBy(8000).length, 11);
  assert.equal(nextUnlock(150, earnedBy(150)).left, 50);
  assert.equal(nextUnlock(3500, earnedBy(3500)).item.id, "blackcard");
  assert.equal(nextUnlock(8000, earnedBy(8000)), null);

  const { eco } = setup();
  const event = eco.charge({ amount: 200, reason: "够了" });
  assert.deepEqual(event.unlocked, ["window"]);
  assert.equal(eco.buyGallery("gaze"), null);
  assert.equal(eco.setSnap("shopping"), false);
  assert.ok(eco.buyGallery("shopping"));
  assert.equal(eco.balance, 500 - 200 - galleryItem("shopping").price);
  assert.equal(eco.buyGallery("shopping"), null);
  assert.equal(eco.setSnap("shopping"), true);
  assert.ok(eco.state.snapImage.includes("shopping"));
});

// ---------- 数据适配器 ----------

test("without a backend everything stays on this device", async () => {
  const { eco, storage } = setup();
  let calls = 0;
  const api = createApi({ economy: eco, storage, base: "", fetcher: () => { calls += 1; } });
  eco.charge({ amount: 300, reason: "本机" });
  const board = await api.leaderboard();
  await api.sync();
  assert.equal(api.online, false);
  assert.equal(board.source, "local");
  assert.equal(board.rows.filter(({ me }) => me).length, 1);
  assert.deepEqual(board.rows.map(({ total }) => total), board.rows.map(({ total }) => total).sort((a, b) => b - a));
  assert.equal(calls, 0);
});

test("with a backend it syncs, and falls back when the network dies", async () => {
  const { eco, storage } = setup();
  const sent = [];
  const api = createApi({
    economy: eco, storage, base: "https://api.test",
    fetcher: async (url, init) => { sent.push([url, init]); return Response.json({ ok: true, source: "remote", rows: [] }); },
  });
  assert.equal(api.online, true);
  await api.sync();
  assert.equal(sent[0][0], "https://api.test/api/sync");
  assert.equal(JSON.parse(sent[0][1].body).balance, 500);
  assert.equal((await api.leaderboard()).source, "remote");
  const dead = createApi({ economy: eco, storage, base: "https://api.test", fetcher: async () => { throw new Error("down"); } });
  assert.equal((await dead.leaderboard()).source, "local");
  assert.equal(localBoard(0).some(({ me }) => me), true);
  assert.equal(snapshot(eco.state).balance, 500);
});
