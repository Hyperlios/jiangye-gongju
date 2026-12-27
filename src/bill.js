/**
 * 「今晚账单」：纯逻辑，不碰 DOM。
 * 所有商品与金额都是虚构的游戏分数，没有任何真实支付入口。
 */

/** 每档的加单倍率；棋差底价仍由 DIFFICULTIES.pointsPerStone 决定。 */
export const STAKES = { normal: 1, hard: 1.5, hell: 3, supreme: 5 };

/** 每种事件：为什么被记账 + 她替你勾了什么。 */
export const MENU = {
  steal: {
    reasons: ["没看住棋盘", "你走神了", "趁你眨眼", "你在看她的脸"],
    items: [
      ["罚单", 500],
      ["加一瓶黑皮诺", 680],
      ["她的宵夜", 380],
      ["两杯尼格罗尼", 360],
      ["续一小时包厢", 580],
      ["鱼子酱小食", 760],
    ],
  },
  follow: {
    reasons: ["乖乖听话", "她说放你就放", "一句话的事", "没问价"],
    items: [
      ["加单费", 900],
      ["刚看中的红底鞋", 1800],
      ["丝绒手套一双", 720],
      ["新色口红三支", 960],
      ["她点的那支香槟", 1280],
      ["真丝披肩", 1360],
    ],
  },
  offer: {
    reasons: ["把手交给她", "花钱买清闲", "你只管坐着"],
    items: [
      ["代劳费", 1200],
      ["赎手费", 1500],
      ["她的美甲", 880],
      ["一小时肩颈按摩，她的", 1080],
    ],
  },
  redirect: {
    reasons: ["好位置让给她", "心软了", "你先松的手"],
    items: [
      ["谢礼，你付", 980],
      ["珍珠耳钉", 1680],
      ["勃艮第一支", 1380],
      ["后排专车接送", 760],
    ],
  },
  tap: {
    reasons: ["手没挣开", "被她牵着", "力气不够"],
    items: [
      ["牵手计时费", 800],
      ["压在手下的那杯酒", 640],
      ["细链手镯", 1480],
      ["护手霜礼盒", 560],
    ],
  },
  special: {
    reasons: ["忘了推开她", "你没躲", "失神太久"],
    items: [
      ["香槟塔一座", 3800],
      ["黑金小礼服", 4600],
      ["整晚包场", 5200],
      ["那瓶香水，整套", 2900],
    ],
  },
  crimson: {
    reasons: ["酒染了满桌", "没压住绯红", "桌布洗不掉了"],
    items: [
      ["天鹅绒桌布", 2200],
      ["洒掉的那瓶年份酒", 3200],
      ["整面酒墙", 3600],
      ["清洁费", 1600],
    ],
  },
  bigFlip: {
    reasons: ["她高兴了", "庆祝一下", "她笑出声了"],
    items: [
      ["开香槟", 1280],
      ["请全场喝一轮", 1580],
      ["点了支爵士乐队", 1880],
      ["甜品全要", 680],
    ],
  },
  fake: {
    reasons: ["冤枉了她", "抓空了", "碰到她手了"],
    items: [
      ["压惊酒", 520],
      ["赔罪花束", 660],
      ["耳环保养费", 420],
    ],
  },
};

/** 她一次翻走这么多子，就会高兴到想花钱。 */
// 结算 1 点 = 小票上的 ¥10。
export const YUAN_PER_POINT = 10;

export const BIG_FLIP = 5;

export const RANKS = [
  { at: 0, name: "刚进门的", line: "门口那位，先把外套挂好。" },
  { at: 8000, name: "记得住脸的", line: "哦，你。上次坐窗边那个。" },
  { at: 30000, name: "老熟客", line: "老位子给你留了。酒也留了，贵的那种。" },
  { at: 100000, name: "专属买单的", line: "别人递的卡我不接。你的，拿来。" },
  { at: 300000, name: "绛夜的私人钱包", line: "出门忘带包了。还好带了你。" },
  { at: 1000000, name: "不问价的那位", line: "你坐着就好。剩下的，我来花。" },
];

function choose(list, rng) {
  return list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
}

const recent = [];

/** 生成一条加单。尽量不连着勾同一样东西。 */
export function makeCharge(kind, { diffId = "normal", rng = Math.random } = {}) {
  const menu = MENU[kind];
  if (!menu) throw new Error(`unknown charge: ${kind}`);
  const fresh = menu.items.filter(([item]) => !recent.includes(item));
  const [item, price] = choose(fresh.length ? fresh : menu.items, rng);
  recent.push(item);
  if (recent.length > 5) recent.shift();
  const stake = STAKES[diffId] || 1;
  return {
    kind,
    reason: choose(menu.reasons, rng),
    item,
    amount: Math.round((price * stake) / 10) * 10,
  };
}

export function formatYuan(value) {
  return `¥${Math.round(value).toLocaleString("en-US")}`;
}

export function sumCharges(entries) {
  return entries.reduce((sum, entry) => sum + entry.amount, 0);
}

/** 当前头衔、下一档，以及中间的进度（0–1）。 */
export function rankFor(total) {
  let index = 0;
  while (index + 1 < RANKS.length && total >= RANKS[index + 1].at) index += 1;
  const rank = RANKS[index];
  const next = RANKS[index + 1] || null;
  const progress = next ? (total - rank.at) / (next.at - rank.at) : 1;
  return { index, rank, next, progress, missing: next ? next.at - total : 0 };
}

/**
 * 终局小票。加单在对局中已经实时入账，
 * 所以这里的 due 只有还没入账的棋差与代下加成，避免重复计算。
 */
export function buildReceipt({ settlement, entries, hostStones, playerStones, pointsPerStone }) {
  const base = settlement.base * YUAN_PER_POINT;
  // 小票上写的是「差额加五成」，就只按差额算；听话的次数已经在加单里收过了。
  const proxyBonus = settlement.proxyBonus > 0 ? Math.round(base * 0.5) : 0;
  const merged = new Map();
  for (const entry of entries) {
    const row = merged.get(entry.item);
    if (row) {
      row.count += 1;
      row.amount += entry.amount;
    } else {
      merged.set(entry.item, { label: entry.item, note: entry.reason, count: 1, amount: entry.amount });
    }
  }
  const rows = [
    {
      label: "棋差买单",
      note:
        settlement.diff > 0
          ? `${hostStones} 比 ${playerStones}，差 ${settlement.diff} 颗 × ${formatYuan(pointsPerStone * YUAN_PER_POINT)}`
          : `${hostStones} 比 ${playerStones}，这项她没话说`,
      count: 1,
      amount: base,
    },
  ];
  if (proxyBonus > 0) {
    rows.push({ label: "代下加成", note: "手交出去过，差额加五成", count: 1, amount: proxyBonus });
  }
  rows.push(...merged.values());
  const due = base + proxyBonus;
  const addOns = sumCharges(entries);
  return { rows, due, addOns, total: due + addOns };
}

/** 夜场的「今晚」到中午十二点才算过完。 */
export function nightKey(date = new Date()) {
  const shifted = new Date(date.getTime() - 12 * 3600 * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return `${shifted.getFullYear()}-${pad(shifted.getMonth() + 1)}-${pad(shifted.getDate())}`;
}
