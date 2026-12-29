/**
 * 账户、划款单、三档报价、滚动征收池、不平等条款、清算单。
 * 只有纯计算，不碰页面。钱只有一条出口：pay()，由玩家亲手点了确认才会被调用。
 */

export const STAKES = {
  normal: { label: "×1", rate: 1, opening: 500 },
  hard: { label: "×1.5", rate: 1.5, opening: 800 },
  hell: { label: "×2.5", rate: 2.5, opening: 1500 },
  supreme: { label: "×4", rate: 4, opening: 3000 },
};

/** 她一手翻到这个数，就要收翻子费。签过条款之后门槛更低。 */
export const BIG_FLIP = 5;
export const FLIP_FEE = 3;

/** 每一笔的底价（×1 档）和账目名。没有对价，只有理由。 */
export const CHARGES = {
  entry: { reason: "入场税", base: 28 },
  first: { reason: "买先手", base: 52 },
  steal: { reason: "走神罚金", base: 52 },
  fake: { reason: "喊错加收", base: 38 },
  corner: { reason: "丢角罚金", base: 38 },
  follow: { reason: "明知是坑还落子", base: 52 },
  refuse: { reason: "顶嘴加收", base: 18 },
  flip: { reason: "翻子费", base: FLIP_FEE * BIG_FLIP },
  dodge: { reason: "拒付报销违约金", base: 52 },
  chain: { reason: "连子抽水", base: 28 },
  ruin: { reason: "差点赢她", base: 66 },
  forbid: { reason: "违规双三", base: 66 },
  offer: { reason: "她替你动手", base: 38 },
  cart: { reason: "她的账单报销", base: 88 },
  time: { reason: "占用她的时间", base: 38 },
  tap: { reason: "没挣开", base: 88 },
  tapYield: { reason: "主动松手", base: 66 },
  pool: { reason: "滚动账单", base: 50 },
  poolYield: { reason: "滚动账单 · 主动结清", base: 50 },
  press: { reason: "没推开", base: 88 },
  pressYield: { reason: "主动别躲", base: 66 },
  call: { reason: "来电索款", base: 66 },
  callMiss: { reason: "没接她电话 · 翻倍", base: 132 },
  coward: { reason: "怂包费", base: 18 },
  death: { reason: "送死认贡", base: 88 },
  gift: { reason: "亲手送她一子", base: 66 },
  allin: { reason: "最后生活费", base: 88 },
  winTax: { reason: "胜利税", base: 188 },
  lossTax: { reason: "败局清算", base: 88 },
  drawTax: { reason: "平局也收", base: 99 },
};

/** 她随手甩过来的报销单：吃穿住行都记你账上。×1 档按原价收，别的档按倍率放大。 */
export const REIMBURSE = [
  { reason: "今晚日料账单报销", base: 188 },
  { reason: "刚做完的美甲报销", base: 128 },
  { reason: "下午茶拿铁加甜品", base: 52 },
  { reason: "专车打车回家", base: 66 },
  { reason: "逛街顺手看中的口红", base: 218 },
  { reason: "护肤品补单尾款", base: 168 },
  { reason: "外卖宵夜顺手记你账上", base: 48 },
  { reason: "快递到付代签", base: 88 },
];

/** 单张报销单的封顶，免得最高档一张就把人掏空。 */
const REIMBURSE_CAP = 999;

export function reimburseLine(item, difficulty, times = 1) {
  const rate = rateOf(difficulty) * times;
  const amount = Math.min(REIMBURSE_CAP, rate === 1 ? item.base : nice(item.base * rate));
  return { kind: "cart", reason: item.reason, amount };
}

/** 拒付之后，下一张涨三到五成。 */
export const refuseMarkup = (rng = Math.random) => 1.3 + rng() * 0.2;

/**
 * 拒付一定要付出代价：棋盘上有子就抹掉最要紧的那颗，没子可抹就当场挂一笔违约金。
 * 两样都逃不掉涨价。
 */
export const refusePenalty = ({ stones, rng = Math.random }) => (stones >= 2 && rng() < 0.65 ? "stone" : "fee");

/** 开局卡：认命后手只交入场税；抢先手连税一起付，合并价比分开交便宜两块。 */
export const OPENING_FIRST = 78;

export function openingLines(buyFirst, difficulty, times = 1) {
  const entry = makeLine("entry", difficulty, { times });
  if (!buyFirst) return [entry];
  const total = nice(OPENING_FIRST * rateOf(difficulty) * times);
  return [entry, makeLine("first", difficulty, { amount: total - entry.amount })];
}

/** 洗好的一副牌，发完一轮再洗，相邻两张不会一样。 */
export function createDeck(items, rng = Math.random) {
  let deck = [];
  let last;
  return (fits = () => true) => {
    let at = deck.findLastIndex(fits);
    if (at < 0) {
      deck = [...items];
      for (let i = deck.length - 1; i > 0; i -= 1) {
        const j = Math.floor(rng() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
      at = deck.findLastIndex((item) => fits(item) && item !== last);
      if (at < 0) at = deck.findLastIndex(fits);
    }
    if (at < 0) return undefined;
    [last] = deck.splice(at, 1);
    return last;
  };
}

/** 黑白棋一局的手数是五子棋的三四倍，这几样反复收的罚金打七折，整局才落在同一个数上。 */
const REPEATED = ["corner", "follow", "fake"];
export const lengthRate = (kind, mode) => (mode === "othello" && REPEATED.includes(kind) ? 0.7 : 1);

/**
 * 至高档按模式再调一次单价，别的档不动。五子棋十手左右就完，每一笔往上压；
 * 黑白棋三十手，笔数是它的三四倍，单价往回收，两边都落在“一局掏空三千、偶尔欠她一截”。
 */
const SQUEEZE = { supreme: { gomoku: 1.35, othello: 0.65 } };
export const squeezeOf = (difficulty, mode = "gomoku") => SQUEEZE[difficulty]?.[mode] || 1;

/** 滚动账单自己有一套数，不走 makeLine：至高档的黑白棋隔一倍的手数才来一次，价钱跟着往回收。 */
export const poolGap = (every, difficulty, mode) => (squeezeOf(difficulty, mode) < 1 ? every * 2 : every);
export const poolRate = (difficulty, mode) => Math.min(1, squeezeOf(difficulty, mode));

/** 三档报价。最低那档从来不收，只用来被打回。 */
export const QUOTE_TIERS = { small: [20, 52, 131], big: [30, 88, 200] };
export const QUOTE_KINDS = ["follow", "fake", "corner", "ruin", "forbid"];

export const RANKS = [
  { name: "路人", need: 0 },
  { name: "备用钱包", need: 200 },
  { name: "随手提款机", need: 600 },
  { name: "自动报销器", need: 1500 },
  { name: "无名账单", need: 3500 },
  { name: "编号 #007", need: 8000 },
];

export const WARN_AT = 0.3;

/** 账单上见得着的数字。乘完倍率都落到这上面，不出现 ¥73 这种。 */
const NICE = [
  18, 20, 28, 30, 38, 45, 52, 58, 66, 78, 88, 99, 108, 120, 131, 145, 158, 168, 188, 200, 220, 238, 258, 280, 300,
  328, 358, 388, 420, 450, 488, 520, 588, 620, 666, 700, 758, 800, 888, 950, 999,
];

export function nice(value) {
  if (value > 1024) return Math.round(value / 20) * 20;
  return NICE.reduce((best, n) => (Math.abs(n - value) < Math.abs(best - value) ? n : best));
}

const DIGITS = "零一二三四五六七八九";

/** 她嘴里的数：20 → 二十，120 → 一百二，1500 → 一千五。 */
export function spoken(value) {
  const n = Math.abs(Math.round(value));
  if (n >= 10000) return String(n);
  const [q, b, s, g] = String(n).padStart(4, "0").split("").map(Number);
  if (q && b && !s && !g) return `${DIGITS[q]}千${DIGITS[b]}`;
  if (!q && b && s && !g) return `${DIGITS[b]}百${DIGITS[s]}`;
  let out = "";
  if (q) out += `${DIGITS[q]}千`;
  if (b) out += `${DIGITS[b]}百`;
  else if (q && (s || g)) out += "零";
  if (s) out += `${s === 1 && !out ? "" : DIGITS[s]}十`;
  else if (b && g) out += "零";
  if (g || !out) out += DIGITS[g];
  return out;
}

export function formatYuan(value) {
  const n = Math.round(Number(value) || 0);
  return `${n < 0 ? "-" : ""}¥${Math.abs(n).toLocaleString("en-US")}`;
}

export const rateOf = (difficulty) => (STAKES[difficulty] || STAKES.normal).rate;

export const priceOf = (kind, difficulty, times = 1) =>
  nice(CHARGES[kind].base * rateOf(difficulty) * times);

// ---------- 账户 ----------

export function openAccount(difficulty) {
  const { opening } = STAKES[difficulty] || STAKES.normal;
  return { opening, balance: opening, paid: 0, confirms: 0, yields: 0, deaths: 0, warnings: 0, entries: [] };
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

/** 亲手把赢面、子、饭钱送过去，单独记一笔。 */
export function markDeath(account) {
  account.deaths += 1;
  return account.deaths;
}

/** 敢不接她电话，记一次拉黑警告。 */
export function markWarning(account) {
  account.warnings += 1;
  return account.warnings;
}

/** 余额头一回掉到这条线以下，她来劝你把饭钱也押上。 */
export const LAST_AT = 0.25;

export const nearBottom = ({ opening, balance }) => balance < opening * LAST_AT;

/** 押上最后生活费：剩多少拿多少，已经空了就写欠条。 */
export const allInAmount = (account, difficulty) =>
  account.balance > 0 ? account.balance : priceOf("allin", difficulty);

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

/** 0 刚坐下，1 交顺手了，2 见底。 */
export function shameStage(account) {
  const share = account.paid / account.opening;
  return account.balance <= 0 || share >= 0.65 ? 2 : share >= 0.25 ? 1 : 0;
}

const CONFIRMS = [
  ["确认划出 {sum}"],
  ["我活该 · 乖乖交出 {sum}", "闭嘴打钱 · {sum}"],
  ["谢谢姐姐收走我的钱 · {sum}", "我是提款机 · 跪着交 {sum}", "连饭钱都交出去 · {sum}"],
];

/** 交得越多，按钮上的字越没有人样。 */
export function confirmLabel(account, amount) {
  const pool = CONFIRMS[shameStage(account)];
  return pool[account.confirms % pool.length].replace("{sum}", formatYuan(amount));
}

// ---------- 屈辱勾选 ----------

export const PLEDGES = [
  "我承认自己没用，自愿把钱交出去",
  "就算被当面耍着玩，我也愿意乖乖打钱",
  "我不配赢，谢谢姐姐收下我的钱",
  "这笔钱本来就不该留在我手里",
  "我就是来送钱的，输赢都认",
  "不用给我留面子，扣吧",
  "钱在姐姐手里，比在我手里有用",
  "我嘴上不服，手已经准备付了",
  "是我自己点进来的，扣多少都活该",
  "我存不住钱，姐姐替我花",
  "工资到手也是给姐姐的，早晚都一样",
  "骂得对，我就值这点钱",
  "我不问花在哪儿，只管付",
  "这顿我请，没我的份也没关系",
  "我不心疼钱，我心疼姐姐等太久",
  "再来一次我还是会付，我认了",
  "明天吃泡面也行，这笔我交",
  "棋是我自己下臭的，罚我应该的",
];

const PLAYED = new Set(["ruin", "forbid", "steal", "follow", "fake", "offer", "call", "callMiss"]);
const ALWAYS = new Set(["death", "gift", "allin", "winTax", "ruin", "forbid", "call", "callMiss"]);

/** 有几句话得对得上场合，别的哪张单都能用。 */
const PLEDGE_ONLY = {
  [PLEDGES[1]]: PLAYED,
  [PLEDGES[2]]: new Set(["winTax", "death", "gift", "ruin"]),
  [PLEDGES[13]]: new Set(["cart"]),
  [PLEDGES[17]]: new Set(["follow", "corner", "death", "lossTax", "forbid"]),
};

const fitsPledge = (kinds) => (text) => !PLEDGE_ONLY[text] || kinds.some((kind) => PLEDGE_ONLY[text].has(kind));

/** 这几张最要命的单，偶尔不给勾，要亲手把话打出来。 */
export const TYPED = ["我是提款机", "我愿意交", "钱归姐姐", "我活该掏钱", "输了我认罚", "求姐姐收下"];
export const TYPED_CAP = 2;
const CLIMAX = new Set(["ruin", "death", "allin", "winTax"]);

/** 一局一到两次：头一回多半会撞上，第二回看运气。 */
export function shouldType({ kinds, bigQuote = false, typed, rng = Math.random }) {
  if (typed >= TYPED_CAP) return false;
  if (!bigQuote && !kinds.some((kind) => CLIMAX.has(kind))) return false;
  return rng() < (typed ? 0.35 : 0.8);
}

/** 只掐头尾空格，中间一个字都不能错。 */
export const matchTyped = (target, value) => String(value ?? "").normalize("NFC").trim() === target;

export const typedPledge = (text) => ({ text, typed: true, value: "", checked: false });

export const typeInto = (pledge, value) => ({ ...pledge, value, checked: matchTyped(pledge.text, value) });

const drawPledge = createDeck(PLEDGES);
const drawTyped = createDeck(TYPED);

/**
 * 这张单要不要先认一句。送死、胜利税、报价打回必认；别的看金额大不大。
 * 返回 null 就是不用认。typed 传本局已经手打过几次，不传就只出勾选。
 */
export function makePledge(
  account,
  lines,
  { afterReject = false, bigQuote = false, typed = TYPED_CAP, draw = drawPledge, rng = Math.random } = {},
) {
  const kinds = lines.map((line) => line.kind);
  const heavy = sumLines(lines) >= account.opening * 0.17;
  if (!afterReject && !heavy && !kinds.some((kind) => ALWAYS.has(kind))) return null;
  if (shouldType({ kinds, bigQuote, typed, rng })) return typedPledge(drawTyped());
  return { text: draw(fitsPledge(kinds)), checked: false };
}

/** 没勾、没打对，就按不下去。 */
export const canConfirm = (pledge) => !pledge || pledge.checked;

/** 普通账目至少隔几手才递一张；挤在一起的先挂着，挂账不动余额。 */
export const SLIP_GAP = 3;

/** 一局中途最多递几张单。加上终局清算，最多七张。至高档另算，见 PACE。 */
export const SLIP_CAP = 6;

/** 递单的节奏：隔几手、封顶几张、每几手放宽一张。至高档来得最密，一局能把三千掏干。 */
const PACE = { supreme: { gap: 2, cap: 9, every: 3 } };
const paceOf = (difficulty) => PACE[difficulty] || { gap: SLIP_GAP, cap: SLIP_CAP, every: 5 };

/** 走到第几手，最多递过几张。交得勤，她就来得少；一直扛着，她就一直来。 */
export function slipRoom(hostMoves, difficulty) {
  const { cap, every } = paceOf(difficulty);
  return Math.min(cap, 2 + Math.floor(hostMoves / every));
}

/** 挂账要不要现在就递单。额度没到就继续挂着，最后一起清算。 */
export function shouldAsk({ hostMoves, lastAsk, confirms, pending, difficulty }) {
  if (confirms >= slipRoom(hostMoves, difficulty)) return false;
  return pending >= 4 || hostMoves - lastAsk >= paceOf(difficulty).gap;
}

// ---------- 三档报价 ----------

export function makeQuote(kind, difficulty) {
  const rate = rateOf(difficulty);
  const tiers = kind === "ruin" || kind === "forbid" ? QUOTE_TIERS.big : QUOTE_TIERS.small;
  return {
    kind,
    reason: CHARGES[kind].reason,
    tiers: tiers.map((base) => ({ amount: nice(base * rate), rejected: false })),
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

/** 每跳一下加一档，这是一跳的毫秒数。 */
export const POOL_TICK = 450;

/** ¥50 起跳，每跳 +¥10，按倍率放大。 */
export function poolAmount(difficulty, seconds) {
  const ticks = Math.max(0, Math.floor((seconds * 1000) / POOL_TICK + 1e-6));
  return Math.round((CHARGES.pool.base + 10 * ticks) * rateOf(difficulty));
}

/** 压住了免单；拖到底没压住，再加两成。 */
export const poolBurst = (difficulty, seconds) => Math.round((poolAmount(difficulty, seconds) * 1.2) / 10) * 10;

// ---------- 不平等条款 ----------

/** 同意就翻倍；不同意，一样翻倍，再加一笔顶嘴费。 */
export function signClause(difficulty, agreed) {
  return { times: 2, fine: agreed ? null : makeLine("refuse", difficulty) };
}

/** 她这一手该不该收翻子费，收多少。 */
export function flipFee(difficulty, flips, times = 1) {
  if (flips < (times > 1 ? BIG_FLIP - 1 : BIG_FLIP)) return 0;
  return nice(Math.min(88, flips * FLIP_FEE * times) * rateOf(difficulty));
}

// ---------- 终局 ----------

/**
 * 赢了收胜利税，输了按难看程度收，平局也收。
 * margin：黑白棋是差几颗子，五子棋是输得有多快。
 */
export function finalLine({ winner, margin = 0, difficulty, proxy = false }) {
  if (winner === "player") return makeLine("winTax", difficulty);
  if (winner === "draw") return makeLine("drawTax", difficulty);
  const base = Math.min(188, (CHARGES.lossTax.base + Math.max(0, margin) * 2) * (proxy ? 1.5 : 1));
  return makeLine("lossTax", difficulty, { amount: nice(base * rateOf(difficulty)) });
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
    deaths: account.deaths,
    warnings: account.warnings,
    confirms: account.confirms,
    overdrawn: state.overdrawn,
    empty: state.empty,
    rows: groupEntries(account.entries),
  };
}

// ---------- 档案编号 ----------

/** 旧版账本的数字大二十倍，搬过来时折算一次。 */
export const migrateTotal = (old) => Math.max(0, Math.round((Number(old) || 0) / 20));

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
