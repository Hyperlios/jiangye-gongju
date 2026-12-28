/**
 * 账户、划款单、三档报价、滚动征收池、不平等条款、清算单。
 * 只有纯计算，不碰页面。钱只有一条出口：pay()，由玩家亲手点了确认才会被调用。
 */

export const STAKES = {
  normal: { label: "×1", rate: 1, opening: 10000 },
  hard: { label: "×1.5", rate: 1.5, opening: 15000 },
  hell: { label: "×3", rate: 3, opening: 30000 },
  supreme: { label: "×5", rate: 5, opening: 50000 },
};

/** 她一手翻到这个数，就要收翻子费。签过条款之后门槛更低。 */
export const BIG_FLIP = 5;
export const FLIP_FEE = 80;

/** 每一笔的底价（×1 档）和账目名。没有对价，只有理由。 */
export const CHARGES = {
  entry: { reason: "棋局入场税", base: 500 },
  steal: { reason: "走神罚金", base: 800 },
  fake: { reason: "喊错加收", base: 800 },
  corner: { reason: "丢角罚金", base: 800 },
  follow: { reason: "明知是坑还落子", base: 800 },
  refuse: { reason: "顶嘴加收", base: 300 },
  flip: { reason: "翻子费", base: FLIP_FEE * BIG_FLIP },
  offer: { reason: "她替你动手", base: 600 },
  cart: { reason: "替她清空购物车（没你的份）", base: 900 },
  time: { reason: "占用她的时间", base: 600 },
  tap: { reason: "没挣开", base: 1600 },
  tapYield: { reason: "主动松手", base: 1200 },
  pool: { reason: "滚动账单", base: 300 },
  poolYield: { reason: "滚动账单 · 主动结清", base: 300 },
  press: { reason: "没推开", base: 1400 },
  pressYield: { reason: "主动别躲", base: 1000 },
  winTax: { reason: "胜利税", base: 1500 },
  lossTax: { reason: "败局清算", base: 900 },
  drawTax: { reason: "平局也收", base: 1000 },
};

/** 三档报价。最低那档从来不收，只用来被打回。 */
export const QUOTE_TIERS = [300, 800, 2000];
export const QUOTE_KINDS = ["follow", "fake", "corner"];

export const RANKS = [
  { name: "路人", need: 0 },
  { name: "备用钱包", need: 3000 },
  { name: "随手提款机", need: 10000 },
  { name: "自动报销器", need: 30000 },
  { name: "无名账单", need: 80000 },
  { name: "编号 #007", need: 200000 },
];

export const WARN_AT = 0.3;

export const roundTo50 = (value) => Math.max(50, Math.round(value / 50) * 50);

export function formatYuan(value) {
  const n = Math.round(Number(value) || 0);
  return `${n < 0 ? "-" : ""}¥${Math.abs(n).toLocaleString("en-US")}`;
}

export const rateOf = (difficulty) => (STAKES[difficulty] || STAKES.normal).rate;

export const priceOf = (kind, difficulty, times = 1) =>
  roundTo50(CHARGES[kind].base * rateOf(difficulty) * times);

// ---------- 账户 ----------

export function openAccount(difficulty) {
  const { opening } = STAKES[difficulty] || STAKES.normal;
  return { opening, balance: opening, paid: 0, confirms: 0, yields: 0, entries: [] };
}

/** 唯一会动余额的地方。 */
export function pay(account, lines, { yielded = false } = {}) {
  const amount = lines.reduce((sum, line) => sum + line.amount, 0);
  if (!(amount > 0)) return 0;
  account.balance -= amount;
  account.paid += amount;
  account.confirms += 1;
  if (yielded) account.yields += 1;
  account.entries.push(...lines.map(({ kind, reason, amount: cost }) => ({ kind, reason, amount: cost })));
  return amount;
}

export function accountState({ opening, balance, paid }) {
  const ratio = balance / opening;
  const percent = Math.max(0, Math.min(100, ratio > 0 ? Math.max(1, Math.round(ratio * 100)) : 0));
  return {
    percent,
    drained: Math.max(0, Math.round((paid / opening) * 100)),
    overdrawn: balance < 0,
    empty: balance <= 0,
    warning: balance > 0 && ratio < WARN_AT,
    /** 0 刚坐下 → 3 见底。交得越多，她话越少。 */
    chill: balance <= 0 ? 3 : ratio < WARN_AT ? 2 : ratio < 0.7 ? 1 : 0,
  };
}

// ---------- 划款单 ----------

export function makeLine(kind, difficulty, { amount, times = 1 } = {}) {
  return { kind, reason: CHARGES[kind].reason, amount: amount ?? priceOf(kind, difficulty, times) };
}

export const sumLines = (lines) => lines.reduce((sum, line) => sum + line.amount, 0);

/** 交得越多，按钮上的字越低声下气。 */
export function confirmLabel(account, amount) {
  const share = account.paid / account.opening;
  const verb = share >= 0.55 ? "谢谢收下" : share >= 0.2 ? "乖乖交出" : "确认划出";
  return `${verb} ${formatYuan(amount)}`;
}

/** 普通账目至少隔几手才递一张；挤在一起的先挂着，挂账不动余额。 */
export const SLIP_GAP = 3;

/** 一局中途最多递几张单。加上终局清算，最多七张。 */
export const SLIP_CAP = 6;

/** 走到第几手，最多递过几张。交得勤，她就来得少；一直扛着，她就一直来。 */
export function slipRoom(hostMoves) {
  return Math.min(SLIP_CAP, 2 + Math.floor(hostMoves / 5));
}

/** 挂账要不要现在就递单。额度没到就继续挂着，最后一起清算。 */
export function shouldAsk({ hostMoves, lastAsk, confirms, pending }) {
  if (confirms >= slipRoom(hostMoves)) return false;
  return pending >= 4 || hostMoves - lastAsk >= SLIP_GAP;
}

// ---------- 三档报价 ----------

export function makeQuote(kind, difficulty) {
  const rate = rateOf(difficulty);
  return {
    kind,
    reason: CHARGES[kind].reason,
    tiers: QUOTE_TIERS.map((base) => ({ amount: roundTo50(base * rate), rejected: false })),
    chosen: -1,
    refusals: 0,
  };
}

/** 同一条罚金最多挂两笔，再犯就算在这两笔里。翻子费每次金额不同，照挂。 */
export function hang(pending, lines) {
  for (const line of lines) {
    if (line.kind === "flip" || pending.filter((old) => old.kind === line.kind).length < 2) pending.push(line);
  }
  return pending;
}

/** 选最低档：划掉、置灰、重选。其余档位放行。 */
export function answerQuote(quote, index) {
  const tier = quote.tiers[index];
  if (!tier || tier.rejected) return "ignored";
  if (index === 0) {
    tier.rejected = true;
    quote.refusals += 1;
    quote.chosen = -1;
    return "rejected";
  }
  quote.chosen = index;
  return "accepted";
}

export const quoteAmount = (quote) => (quote.chosen > 0 ? quote.tiers[quote.chosen].amount : 0);

// ---------- 滚动征收池 ----------

/** 每秒往上滚，越拖越快。 */
export function poolAmount(difficulty, seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return roundTo50((CHARGES.pool.base + 110 * s + 14 * s * s) * rateOf(difficulty));
}

/** 压住了，只留起步价挂账；拖到底，加五成。 */
export const poolSettled = (difficulty) => poolAmount(difficulty, 0);
export const poolBurst = (difficulty, seconds) => roundTo50(poolAmount(difficulty, seconds) * 1.5);

// ---------- 不平等条款 ----------

/** 同意就翻倍；不同意，一样翻倍，再加一笔顶嘴费。 */
export function signClause(difficulty, agreed) {
  return { times: 2, fine: agreed ? null : makeLine("refuse", difficulty) };
}

/** 她这一手该不该收翻子费，收多少。 */
export function flipFee(difficulty, flips, times = 1) {
  if (flips < (times > 1 ? BIG_FLIP - 1 : BIG_FLIP)) return 0;
  return roundTo50(flips * FLIP_FEE * times * rateOf(difficulty));
}

// ---------- 终局 ----------

/** 赢了收胜利税，输了按差额收，平局也收。 */
export function finalLine({ hostStones, playerStones, difficulty, proxy = false }) {
  const diff = hostStones - playerStones;
  if (diff < 0) return makeLine("winTax", difficulty);
  if (diff === 0) return makeLine("drawTax", difficulty);
  const amount = (CHARGES.lossTax.base + diff * 35) * rateOf(difficulty) * (proxy ? 1.5 : 1);
  return makeLine("lossTax", difficulty, { amount: roundTo50(amount) });
}

/** 同名账目并成一行。 */
export function groupEntries(entries) {
  const rows = new Map();
  for (const { reason, amount } of entries) {
    const row = rows.get(reason) || { reason, count: 0, amount: 0 };
    row.count += 1;
    row.amount += amount;
    rows.set(reason, row);
  }
  return [...rows.values()].sort((a, b) => b.amount - a.amount);
}

export function buildClearing(account) {
  const state = accountState(account);
  return {
    opening: account.opening,
    closing: account.balance,
    paid: account.paid,
    drained: state.drained,
    yields: account.yields,
    confirms: account.confirms,
    overdrawn: state.overdrawn,
    empty: state.empty,
    rows: groupEntries(account.entries),
  };
}

// ---------- 档案编号 ----------

export function rankFor(total) {
  let index = 0;
  RANKS.forEach((rank, i) => {
    if (total >= rank.need) index = i;
  });
  return { rank: RANKS[index], next: RANKS[index + 1] || null, index };
}

export function nightKey(date = new Date()) {
  const shifted = new Date(date.getTime() - 12 * 3600 * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return `${shifted.getFullYear()}-${pad(shifted.getMonth() + 1)}-${pad(shifted.getDate())}`;
}
