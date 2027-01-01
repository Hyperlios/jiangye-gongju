import { matchTyped, rankFor } from "./bill.js";
import { earnedBy, galleryItem } from "./gallery.js";

/**
 * 全站统一账户。纯逻辑，不碰页面：存储、时钟都从外面传进来，方便测试。
 * 谁要花钱都走 charge，谁要进钱都走 credit，流水只在这两处记。
 */
export const ECONOMY_KEY = "jy-economy";
export const START_BALANCE = 500;
export const LEDGER_CAP = 30;

export const CHECKIN = { base: 60, step: 15, cap: 150 };
export const DEBT = { principals: [300, 500, 1000], interest: 0.2 };
export const DEBT_PHRASES = ["我自愿背债", "欠债我还", "借了就认账", "我拿余生还"];

/** 两种苦力轮着来：手打认怂句、连点搬砖。 */
export const JOBS = [
  { id: "type", name: "手打认怂", pay: 68, rounds: 2 },
  { id: "click", name: "连点搬砖", pay: 48, taps: 25 },
];
export const WORK_PHRASES = [
  "我穷得理直气壮",
  "我来挣钱给你花",
  "没钱是我没本事",
  "我这双手只配搬砖",
  "挣多少都归你",
  "我又把钱输光了",
  "饭可以晚点吃",
  "你花钱我干活",
];

/** 按本地日历算哪一天，零点翻篇。 */
export function dayKey(date) {
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const yesterdayOf = (date) => dayKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1));

export const checkinPay = (streak) => Math.min(CHECKIN.cap, CHECKIN.base + CHECKIN.step * (Math.max(1, streak) - 1));
export const debtOwed = (principal) => Math.round(principal * (1 + DEBT.interest));

const amountOf = (value, low = -Infinity) => {
  const number = Math.round(Number(value));
  return Number.isFinite(number) ? Math.max(low, number) : Math.max(low, 0);
};

const blank = () => ({
  version: 1,
  balance: START_BALANCE,
  debt: 0,
  totalTribute: 0,
  todayTribute: 0,
  day: "",
  checkinStreak: 0,
  lastCheckinDate: "",
  unlockedGallery: [],
  reimbursedToday: [],
  ledger: [],
  snapImage: "heels",
  jobsDone: 0,
  wins: 0,
  rounds: 0,
});

/** 存坏了的、缺字段的、被人手改过的都收拾成能用的样子。 */
function revive(raw) {
  const base = blank();
  if (!raw || typeof raw !== "object") return base;
  const list = (value) => (Array.isArray(value) ? value : []);
  const text = (value) => (typeof value === "string" ? value : "");
  return {
    ...base,
    balance: "balance" in raw ? amountOf(raw.balance) : START_BALANCE,
    debt: amountOf(raw.debt, 0),
    totalTribute: amountOf(raw.totalTribute, 0),
    todayTribute: amountOf(raw.todayTribute, 0),
    day: text(raw.day),
    checkinStreak: amountOf(raw.checkinStreak, 0),
    lastCheckinDate: text(raw.lastCheckinDate),
    unlockedGallery: [...new Set(list(raw.unlockedGallery).filter(galleryItem))],
    reimbursedToday: list(raw.reimbursedToday).filter((id) => typeof id === "string"),
    ledger: list(raw.ledger)
      .filter((entry) => entry && Number.isFinite(entry.amount) && typeof entry.reason === "string")
      .slice(0, LEDGER_CAP),
    snapImage: galleryItem(raw.snapImage) ? raw.snapImage : "heels",
    jobsDone: amountOf(raw.jobsDone, 0),
    wins: amountOf(raw.wins, 0),
    rounds: amountOf(raw.rounds, 0),
  };
}

/** 存储不可用（无痕、被禁）时退回内存，页面照样能玩。 */
function read(storage) {
  try {
    return JSON.parse(storage.getItem(ECONOMY_KEY));
  } catch {
    return null;
  }
}

export function createEconomy({ storage, now = () => new Date(), seedTotal = 0 } = {}) {
  const saved = read(storage);
  const state = revive(saved);
  if (!saved) state.totalTribute = amountOf(seedTotal, 0);
  const listeners = new Set();

  const save = () => {
    try {
      storage.setItem(ECONOMY_KEY, JSON.stringify(state));
    } catch {
      /* 存不进去就只留在内存里 */
    }
  };
  const emit = (event) => listeners.forEach((fn) => fn(event));

  /** 过了零点，今日数字清掉。每次读写之前都先看一眼。 */
  function roll() {
    const today = dayKey(now());
    if (state.day === today) return;
    state.day = today;
    state.todayTribute = 0;
    state.reimbursedToday = [];
    save();
  }

  function record(entry) {
    state.ledger.unshift({ at: now().getTime(), balance: state.balance, ...entry });
    state.ledger.length = Math.min(state.ledger.length, LEDGER_CAP);
  }

  function light() {
    const fresh = earnedBy(state.totalTribute).filter((id) => !state.unlockedGallery.includes(id));
    state.unlockedGallery.push(...fresh);
    return fresh;
  }

  /**
   * 扣一笔。overdraft 为真时钱包可以扣成负数；为假时最多扣到零，
   * 剩下的算单局额度（棋局自己带的那份）。整笔都算上贡。
   */
  function charge({ amount, reason, source = "hall", overdraft = true }) {
    roll();
    const cost = amountOf(amount, 0);
    if (!cost) return { amount: 0, paid: 0, credit: 0, unlocked: [] };
    const paid = overdraft ? cost : Math.min(cost, Math.max(0, state.balance));
    const credit = cost - paid;
    state.balance -= paid;
    state.totalTribute += cost;
    state.todayTribute += cost;
    record({ type: "out", source, reason, amount: -cost, credit });
    const unlocked = light();
    save();
    const event = { type: "charge", amount: cost, paid, credit, reason, source, unlocked };
    emit(event);
    return event;
  }

  /** 进一笔。欠款、签到、打工都走这里，不算上贡。 */
  function credit({ amount, reason, source }) {
    roll();
    const gain = amountOf(amount, 0);
    if (!gain) return 0;
    state.balance += gain;
    record({ type: "in", source, reason, amount: gain });
    save();
    emit({ type: "credit", amount: gain, reason, source });
    return gain;
  }

  const today = () => dayKey(now());
  const canCheckin = () => state.lastCheckinDate !== today();
  const nextStreak = () => (state.lastCheckinDate === yesterdayOf(now()) ? state.checkinStreak + 1 : 1);

  function checkin() {
    if (!canCheckin()) return null;
    const streak = nextStreak();
    state.checkinStreak = streak;
    state.lastCheckinDate = today();
    const amount = credit({ amount: checkinPay(streak), reason: `第 ${streak} 天签到低保`, source: "checkin" });
    return { amount, streak };
  }

  const nextJob = () => JOBS[state.jobsDone % JOBS.length];

  /** 一份活干完才给钱，干完换下一种。 */
  function finishJob(id) {
    const job = nextJob();
    if (job.id !== id) return 0;
    state.jobsDone += 1;
    return credit({ amount: job.pay, reason: `打工 · ${job.name}`, source: "work" });
  }

  /** 手打的字对不上，借条就不作数。 */
  function signDebt(principal, phrase, typed) {
    if (!DEBT.principals.includes(principal) || !DEBT_PHRASES.includes(phrase) || !matchTyped(phrase, typed)) return null;
    const owed = debtOwed(principal);
    state.debt += owed;
    credit({ amount: principal, reason: `欠债契约 · 应还 ¥${owed.toLocaleString("en-US")}`, source: "debt" });
    return { principal, owed, debt: state.debt };
  }

  /** 还款只能用钱包里真有的钱，也不会多还。还款不算上贡。 */
  function repay(amount) {
    roll();
    const paid = Math.min(amountOf(amount, 0), state.debt, Math.max(0, state.balance));
    if (!paid) return 0;
    state.balance -= paid;
    state.debt -= paid;
    record({ type: "repay", source: "debt", reason: "还欠款", amount: -paid });
    save();
    emit({ type: "repay", amount: paid, reason: "还欠款", source: "debt" });
    return paid;
  }

  /** 每天每张报销单只能报一次，钱不够就不给报。 */
  function reimburse({ id, reason, amount }) {
    roll();
    if (state.reimbursedToday.includes(id) || state.balance < amount) return null;
    state.reimbursedToday.push(id);
    return charge({ amount, reason, source: "reimburse" });
  }

  /** 花钱直接买断一张，钱也算上贡，所以可能顺带点亮别的。 */
  function buyGallery(id) {
    const item = galleryItem(id);
    if (!item || state.unlockedGallery.includes(id) || state.balance < item.price) return null;
    state.unlockedGallery.push(id);
    return charge({ amount: item.price, reason: `相册买断 · ${item.title}`, source: "gallery" });
  }

  function unlockScratch(id) {
    if (!galleryItem(id) || state.unlockedGallery.includes(id)) return false;
    state.unlockedGallery.push(id);
    save();
    emit({ type: "scratch", id });
    return true;
  }

  function setSnap(id) {
    if (!state.unlockedGallery.includes(id)) return false;
    state.snapImage = id;
    save();
    emit({ type: "snap", id });
    return true;
  }

  /** 战绩：局数和赢数，榜单入口要用。 */
  function finishRound(won = false) {
    state.rounds += 1;
    if (won) state.wins += 1;
    save();
    emit({ type: "round", won });
  }

  roll();
  light();
  save();

  return {
    get state() {
      roll();
      return structuredClone({ ...state, profileRank: rankFor(state.totalTribute).rank.name });
    },
    get balance() {
      return state.balance;
    },
    on(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    afford: (amount) => state.balance >= amount,
    charge,
    credit,
    canCheckin,
    nextStreak,
    checkin,
    nextJob,
    finishJob,
    signDebt,
    repay,
    reimburse,
    buyGallery,
    unlockScratch,
    setSnap,
    finishRound,
  };
}
