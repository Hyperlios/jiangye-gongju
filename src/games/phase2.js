import { phase2 } from "../phase2-copy.js";

export const POP_CAP = 16;
export const SIGN_FEE = 88;
export function split(count, clicks) {
  const size = Math.min(POP_CAP, count + 2);
  const key = [1, 3, 6].includes(clicks) ? `close${clicks}` : size === POP_CAP ? "overflow" : null;
  return { size, key };
}
export const resistance = clicks => 38 + clicks * 18;
export function popupBill(clicks, signed) {
  return signed ? { ending: "surrendered", amount: SIGN_FEE }
    : { ending: "survived", amount: resistance(clicks) * 2 };
}

export const scratchPrice = price => Math.min(18, 8 + Math.floor(price / 200));
export function scratchStage(percent) {
  return percent < 15 ? "p0_15" : percent < 45 ? "p15_45" : percent < 80 ? "p45_80" : percent < 100 ? "p80_99" : "p100";
}
// 等距采样透明度，暗雷直接读同一张遮罩的像素，长距离划线也不会漏检。
export function maskProgress({ data, width, height }, mines, previous) {
  const alpha = (x, y) => data[(y * width + x) * 4 + 3];
  let erased = 0, samples = 0;
  for (let y = 2; y < height; y += 4) {
    for (let x = 2; x < width; x += 4) {
      erased += 255 - alpha(x, y);
      samples++;
    }
  }
  const raw = Math.floor(100 * erased / (255 * samples));
  const percent = raw >= 92 ? 100 : raw;
  const hits = mines.filter(({ x, y }) => alpha(x, y) < 128);
  return { percent, hits, units: Math.floor(percent / 2) - Math.floor(previous / 2) };
}

export const SPINS = 6;
export const BUY_IN = 18;
export function createSlot() {
  const pool = [];
  let paid = false;
  return {
    get left() { return SPINS - pool.length; },
    get tickets() { return pool.slice(); },
    get total() { return pool.reduce((sum, c) => sum + c.amount, 0); },
    spin(combo) {
      if (this.left) pool.push(combo);
    },
    cashout() {
      if (this.left || paid) return 0;
      paid = true;
      return this.total;
    },
  };
}
export function doubleBet(index, balance) {
  const tiers = phase2.casino.doubleTable.tiers;
  const tier = tiers[index];
  const amount = index === tiers.length - 1 ? Math.max(tier.amount, balance) : tier.amount;
  return { tier, amount, drained: balance <= amount, fold: tier.amount / 2 };
}

export function rehabTrial() {
  let over = false, claimed = false, passed = false;
  return {
    finish(elapsed, bait) {
      if (over || (!bait && elapsed < 60000)) return null;
      over = true;
      passed = elapsed >= 60000;
      const seconds = Math.min(60, Math.floor(elapsed / 100) / 10);
      const bracket = seconds < 10 ? "s0_10" : seconds < 25 ? "s10_25" : seconds < 45 ? "s25_45" : "s45_59";
      return { seconds, passed, bracket, penalty: passed ? 0 : bait.penalty };
    },
    claim(economy) {
      if (!passed || claimed) return 0;
      claimed = true;
      return economy.credit({ amount: 100, source: "rehab", reason: "戒贡满一分钟奖金" });
    },
  };
}

export const rareOdds = [0.04, 0.18, 0.4, 0.72];
export function drawSlip(step, rng = Math.random) {
  const rare = rng() < rareOdds[step];
  const pool = phase2.fortune.slips.filter(s => (s.category === "blackGold") === rare);
  return pool[Math.floor(rng() * pool.length)];
}
export function diagnose(san, spent) {
  const mental = [55, 35, 18, 1].filter(limit => san < limit).length;
  const cost = [450, 800, 1200, 1600].filter(limit => spent >= limit).length;
  // 重叠区按理智优先，极端支出与理智归零均直接结案。
  return phase2.abyss.diagnoses[san === 0 || cost === 4 ? 4 : spent < 450 ? 0 : mental];
}
export function consult(state, index) {
  const door = phase2.abyss.doors[state.step];
  if (!door || state.san <= 0) return null;
  const choice = door.options[index];
  const resisted = (state.resisted || 0) + Number(choice.stance === "resist");
  // 十门全抵抗按原稿仅剩 43，结案时回稳 12 点，保留每道题原始扣值。
  const bonus = resisted === 10 ? 12 : 0;
  const san = Math.max(0, state.san + choice.sanDelta + bonus);
  const spent = state.spent + choice.fee;
  const step = state.step + 1;
  return { step, san, spent, resisted, bonus, done: step === 10 || !san };
}

// 独立保存非货币进度。卡号、签文和诊断只存索引，显示时回查原稿。
export function createProgress(storage) {
  const key = "jy-collections";
  let raw;
  try { raw = JSON.parse(storage.getItem(key)); } catch { /* 仅本次有效 */ }
  const slips = phase2.fortune.slips;
  const known = id => slips.some(s => s.id === id);
  const state = {
    subject: /^#\d{3}$/.test(raw?.subject) ? raw.subject : "#" + String(1 + Math.floor(Math.random() * 999)).padStart(3, "0"),
    best: Math.min(60, Math.max(0, Number(raw?.best) || 0)),
    failures: Math.max(0, Math.floor(Number(raw?.failures) || 0)),
    collected: slips.filter(s => Array.isArray(raw?.collected) && raw.collected.includes(s.id)).map(s => s.id),
    day: raw?.day || "",
    step: Math.min(3, Math.max(0, Math.floor(Number(raw?.step) || 0))),
    last: known(raw?.last) ? raw.last : null,
    report: raw?.report && Number.isFinite(raw.report.san) && Number.isFinite(raw.report.spent)
      && /^\d{4}-\d{2}-\d{2}$/.test(raw.report.date) ? raw.report : null,
  };
  function save() {
    try { storage.setItem(key, JSON.stringify(state)); } catch { /* 内存降级 */ }
  }
  save();
  return {
    state,
    record(result) {
      state.best = Math.max(state.best, result.seconds);
      if (!result.passed) state.failures++;
      save();
    },
    next(day) { return day === state.day && state.last ? state.step : 0; },
    collect(day, slip) {
      state.step = Math.min(3, this.next(day) + 1);
      state.day = day;
      state.last = slip.id;
      if (!state.collected.includes(slip.id)) state.collected.push(slip.id);
      save();
    },
    archive(report) {
      state.report = report;
      save();
    },
  };
}
