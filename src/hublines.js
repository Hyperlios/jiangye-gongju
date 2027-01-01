import { phase2 } from "./phase2-copy.js";

/** 大厅和各个新模块里她说的话、按钮上的字。棋局里的台词还在 dialogue.js。 */

export const TABS = [
  { id: "all", name: "全部" },
  { id: "earn", name: "获取金币" },
  { id: "daily", name: "日常贡献" },
  { id: "game", name: "支配游戏" },
];

/** pain 是榨金指数，一到五。wide 的卡片占两格，带图。 */
export const CARDS = [
  { id: "reimburse", tab: "daily", name: "日常报销大厅", sub: "她今天花的八笔，等你认。", pain: 4, wide: true, art: "assets/gallery/gallery-luxury-shopping.jpg", at: "50% 18%", icon: "receipt" },
  { id: "gallery", tab: "daily", name: "绛夜私密相册", sub: "十一张图，交够了才亮。", pain: 3, icon: "photo" },
  { id: "gomoku", tab: "game", name: "绛夜五子棋", sub: "先连五颗的赢。她先手。", pain: 4, wide: true, art: "assets/host-tease.jpg", at: "50% 12%", icon: "stones" },
  { id: "othello", tab: "game", name: "绛夜黑白棋", sub: "翻走你几颗，就收几颗的钱。", pain: 4, icon: "disc" },
  { id: "rush", tab: "game", name: "60 秒倒数 RUSH", sub: "让你别点，你得忍得住。", pain: 5, icon: "clock" },
  { id: "mindgame", tab: "game", name: "猜心 · 双输二选一", sub: "五道题，选哪边都要付钱。", pain: 3, icon: "cards" },
  { id: "monopoly", tab: "game", name: "堕落迷你大富翁", sub: "十六格，没一格给你发钱。", pain: 3, icon: "dice" },
  ...phase2.hubCards,
  { id: "checkin", tab: "earn", name: "每日签到", sub: "一天一份低保，够买杯咖啡。", pain: 1, icon: "calendar" },
  { id: "work", tab: "earn", name: "卑微打工", sub: "打字或者搬砖，挣完拿来交。", pain: 2, icon: "brick" },
  { id: "debt", tab: "earn", name: "欠债契约", sub: "借得快，还的时候多两成。", pain: 5, icon: "seal" },
];

export const HUB_LINES = {
  first: ["进来了就别站着，先看看你还剩多少。", "钱是拿来交的，不是拿来看的。"],
  returning: ["昨天说不来了，今天又坐在这儿。", "走得那么快，回来得更快。", "又来了。钱包还没学会躲我。"],
  broke: ["余额都见底了，还好意思进来？去挣。"],
  debt: ["欠着钱还到处逛，你心真大。"],
  checkin: ["拿去。明天这个时候，它还是我的。", "一天一份，别想多要。", "领低保倒是很准时。", "连着来了这么多天，你是真没别的事。"],
  checkinDone: "今天领过了。明天再来伸手。",
  typeJob: "两句话，一个字都不能错。打完给你结钱。",
  clickJob: "二十五下，一下都不能少。",
  worked: ["挣得这么辛苦，花起来可快了。", "辛苦钱，交起来更疼。", "行，结账。别捂着，迟早是我的。"],
  debtAsk: "挑个数，把字签了。利息两成，签完当场到账。",
  debtDone: ["签得这么快，想过怎么还吗？", "到账了。这钱你捂不热。"],
  repay: ["还得倒是自觉。", "还了一点。剩下的我记着。"],
  clear: "还清了。这么快就想跟我两清？",
  poor: "就剩这点，还想上桌？先去弄点钱。",
  short: "这一笔你现在付不起。",
  reimburse: "今天花了八笔，都在这儿。挑着付，别让我催。",
  gallery: "看可以，先把钱交够。",
  ledger: "你的每一笔我都记着。",
};

export const RULES = [
  ["钱包", "第一次来送你 ¥500。所有玩法共用这一个余额，交出去的都记在流水里。"],
  ["没钱了", "每日签到、打工、签欠债契约，三条路都能弄到钱。借的要多还两成。"],
  ["报销", "八张单子每天换一次顺序。¥150 以上的，要你勾选或者亲手打字才付得出去。"],
  ["相册", "累计交够就自己亮，等不及可以直接花钱买断。"],
  ["两种棋", "每局有自己的额度。你确认的每一笔，也从钱包里走，钱包空了按单局额度玩。"],
  ["倒数、猜心、大富翁", "开局前余额要是正的。玩到一半扣穿了会变成透支，不会把你卡在半路。"],
  ["新房间", "弹窗、刮图、赌场、戒贡、求签和问诊都可透支。离席不再扣款，已记账的保留。"],
  ["想走", "右上角的紧急离席随时能点，走人不收钱。"],
];

/** 流水里每一笔前面标的出处。签到、打工、借还的名目本身就说清楚了，不再标。 */
export const SOURCES = {
  ...Object.fromEntries(phase2.hubCards.map(({ id, sourceLabel }) => [id, sourceLabel])),
  reimburse: "报销大厅",
  gallery: "",
  gomoku: "五子棋",
  othello: "黑白棋",
  rush: "RUSH",
  mindgame: "猜心",
  monopoly: "大富翁",
};
