import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { phase2 } from "../src/phase2-copy.js";
import { createEconomy } from "../src/economy.js";
import {
  split, POP_CAP, popupBill, scratchPrice, maskProgress, scratchStage, createSlot, doubleBet,
  rehabTrial, createProgress, rareOdds, drawSlip, consult, diagnose,
} from "../src/games/phase2.js";

function memory() {
  const store = new Map();
  return { getItem: key => store.get(key), setItem: (key, value) => store.set(key, value) };
}

test("Phase 2 matches the signed-off JSON including every field and line", () => {
  assert.equal(createHash("sha256").update(JSON.stringify(phase2)).digest("hex"), "58ec2f9301eb1e2dc7c93887f577a26e8c0f67dffc22565c4cdee8e6d3ea6d10");
  assert.deepEqual([phase2.popups.windows, phase2.popups.surrender.oaths, phase2.scratch.traps,
    phase2.casino.slot.combos, phase2.casino.doubleTable.tiers, phase2.rehab.baits, phase2.fortune.slips,
    phase2.abyss.doors, phase2.abyss.diagnoses].map(a => a.length), [24, 6, 8, 8, 10, 18, 16, 10, 5]);
});

test("close keeps original windows, adds two, and caps at sixteen", () => {
  for (const n of [1, 3, 6]) assert.deepEqual(split(2*n-1, n), { size: 2*n+1, key: "close"+n });
  assert.deepEqual(split(15, 8), { size: POP_CAP, key: "overflow" });
  assert.equal(split(16, 9).size, 16);
});

test("surrender replaces the escalating timeout bill", () => {
  assert.deepEqual(popupBill(6, true), { ending: "surrendered", amount: 88 });
  assert.deepEqual(popupBill(6, false), { ending: "survived", amount: 292 });
  assert.equal(popupBill(0, false).amount, 76);
});

test("mask measures real alpha, counts each 2% once, detects traps and sweeps from 92%", () => {
  const data = new Uint8ClampedArray(400 * 4 * 4).fill(255);
  const mines = [{ x: 14, y: 2 }, { x: 390, y: 2 }];
  const sample = last => maskProgress({ width: 400, height: 4, data }, mines, last);
  assert.equal(sample(0).percent, 0);
  data.fill(0, 0, 364 * 4 + 400 * 2 * 4);
  assert.deepEqual(sample(89), { percent: 91, units: 1, hits: [mines[0]] });
  assert.equal(sample(91).units, 0);
  data.fill(0, 0, 368 * 4 + 400 * 2 * 4);
  assert.deepEqual(sample(91), { percent: 100, units: 5, hits: [mines[0]] });
  assert.deepEqual([0,15,45,80,100].map(scratchStage), Object.keys(phase2.scratch.stages));
  assert.deepEqual([0,2288].map(scratchPrice), [8,18]);
});

test("scratch grants only the target once and never adds a buyout charge", () => {
  const storage = memory();
  const eco = createEconomy({ storage });
  eco.charge({ amount: 18, source: "scratch", reason: "划开" });
  assert.ok(eco.unlockScratch("throne"));
  assert.ok(!eco.unlockScratch("bad") && !eco.unlockScratch("throne"));
  const state = createEconomy({ storage }).state;
  assert.equal(state.totalTribute, 18);
  assert.deepEqual(state.unlockedGallery, ["heels", "idle", "throne"]);
});

test("slot refuses early redemption, caps tickets, then redeems exactly once", () => {
  const slot = createSlot();
  for (const combo of phase2.casino.slot.combos) {
    if (slot.left) assert.equal(slot.cashout(), 0);
    slot.spin(combo);
  }
  assert.equal(slot.tickets.length, 6);
  assert.equal(slot.cashout(), 768);
  assert.equal(slot.cashout(), 0);
});

test("double table follows ten powers of two and settles the remaining balance", () => {
  for (let i = 0; i < 10; i++) {
    const value = 10 * 2 ** i;
    assert.equal(doubleBet(i, value).amount, value);
    assert.equal(doubleBet(i, value).fold, value / 2);
    assert.equal(doubleBet(i, value - 1).drained, true);
  }
  assert.equal(doubleBet(9, 6800).amount, 6800);
  assert.equal(doubleBet(4, 169).drained, false);
});

test("rehab freezes at tenths and uses each bait's specified double penalty", () => {
  const bait = phase2.rehab.baits[0];
  for (const [ms, bracket] of [[9999,"s0_10"],[10000,"s10_25"],[25000,"s25_45"],[59999,"s45_59"]]) {
    const trial = rehabTrial();
    const result = trial.finish(ms, bait);
    assert.equal(result.seconds, Math.floor(ms/100)/10);
    assert.equal(result.bracket, bracket);
    assert.equal(result.penalty, bait.penalty);
    assert.equal(trial.finish(60000), null);
    assert.equal(trial.claim(), 0);
  }
});

test("rehab awards only after 60 seconds, once, and persists longest time and relapses", () => {
  const eco = createEconomy();
  const storage = memory();
  const record = createProgress(storage);
  const trial = rehabTrial();
  assert.equal(trial.finish(59999), null);
  assert.equal(trial.claim(eco), 0);
  record.record(trial.finish(60000, phase2.rehab.baits[0]));
  assert.equal(trial.claim(eco), 100);
  assert.equal(trial.claim(eco), 0);
  assert.equal(eco.balance, 600);
  record.record({ passed: false, seconds: 20 });
  const { best, failures } = createProgress(storage).state;
  assert.deepEqual([best, failures], [60, 1]);
});

test("fortune rare odds increase at each step and include every slip", () => {
  const got = new Set();
  rareOdds.forEach((p, i) => {
    if (i) assert.ok(p > rareOdds[i - 1]);
    for (let j = 0; j < 100; j++) {
      const values = [j / 100, j / 100];
      const s = drawSlip(i, () => values.shift());
      assert.equal(s.category === "blackGold", j / 100 < p);
      got.add(s.id);
    }
  });
  assert.equal(got.size, 16);
});

test("fortune resets price on local date change and keeps sixteen unique ids", () => {
  const storage = memory();
  const p = createProgress(storage);
  for (const slip of phase2.fortune.slips) p.collect("a", slip);
  p.collect("a", phase2.fortune.slips[1]);
  const again = createProgress(storage);
  assert.equal(again.next("a"), 3);
  assert.equal(again.next("b"), 0);
  assert.equal(again.state.collected.length, 16);
  assert.equal(again.state.last, "slip-02");
});

test("ten doors use exact choice fees and SAN, stopping immediately at zero", () => {
  const ids = new Set();
  for (let n = 0; n <= 10; n++) {
    let state = { step: 0, san: 100, spent: 0 };
    while (!state.done) {
      const i = state.step < n ? 0 : 1;
      const choice = phase2.abyss.doors[state.step].options[i];
      const next = consult(state, i);
      assert.equal(next.san, Math.max(0, state.san + choice.sanDelta + next.bonus));
      assert.equal(next.spent, state.spent + choice.fee);
      state = next;
    }
    assert.equal(consult(state, 0), null);
    ids.add(diagnose(state.san, state.spent).id);
  }
  assert.equal(ids.size, 5);
  let state = { step: 0, san: 100, spent: 0 };
  while (!state.done) state = consult(state, 2);
  assert.equal(state.step, 8);
  assert.equal(state.san, 0);
});

test("diagnosis thresholds, extreme spending and latest archived case", () => {
  assert.deepEqual([55,35,18,1,0].map(v => diagnose(v, 888).id), ["mild","moderate","severe","critical","terminal"]);
  assert.equal(diagnose(55, 1600).id, "terminal");
  const storage = memory(), p = createProgress(storage);
  p.archive({ san: 0, spent: 512, date: "2027-01-02" });
  assert.deepEqual(createProgress(storage).state, p.state);
});

test("timed rooms can dispose a bait without a video and immediately leave", async t => {
  const { night } = await import("../src/views/night.js");
  const stub = { append() {}, replaceChildren() {} };
  globalThis.document = { createElement: () => stub };
  globalThis.cancelAnimationFrame = () => {};
  t.after(() => {
    delete globalThis.document;
    delete globalThis.cancelAnimationFrame;
  });
  const room = night(stub, {}, "rehab");
  room.preview(false);
  room.preview(null);
  room.preview(false);
  room.close();
});
