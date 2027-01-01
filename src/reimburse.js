import { createDeck } from "./bill.js";

/** 一天八张，都是过日子的开销。tag 是单子左上角那一行小字。 */
export const ORDERS = [
  { id: "coffee", reason: "早八冰美式加可颂", amount: 48, tag: "早上 8:12", reply: "咖啡我喝了，困的是你。" },
  { id: "nails", reason: "刚做完的猫眼美甲", amount: 128, tag: "昨天 19:40", reply: "做了两个小时，你付了两秒。" },
  { id: "lunch", reason: "中午日料单人餐", amount: 188, tag: "中午 12:35", reply: "一个人吃的，没打算叫你。" },
  { id: "ride", reason: "打车专车费", amount: 66, tag: "刚刚", reply: "地铁留给你坐，我不挤。" },
  { id: "lipstick", reason: "逛街顺手看中的口红", amount: 218, tag: "昨天 16:05", reply: "颜色很好看，你没机会近看。" },
  { id: "skincare", reason: "护肤品补单尾款", amount: 168, tag: "今天到期", reply: "尾款你付，脸是我的。" },
  { id: "heels", reason: "看中的黑丝高跟", amount: 298, tag: "购物车第 3 天", reply: "明天就穿，不拍给你看。" },
  { id: "supper", reason: "外卖夜宵加甜品", amount: 58, tag: "昨晚 23:48", reply: "吃了一半就饱了，钱是整份的。" },
];

export const NEED_PLEDGE = 150;
export const BONUS_AT = 3;

const PLEDGES = [
  { text: "这笔是我抢着付的，没人逼我", typed: false },
  { text: "她花得开心，我少吃两顿没关系", typed: false },
  { text: "我来付钱", typed: true },
  { text: "这单算我的", typed: true },
  { text: "我活该买单", typed: true },
];

/** 金额够大才要认一句，勾选和手打混着来。 */
export function createOrderPledge(rng = Math.random) {
  const draw = createDeck(PLEDGES, rng);
  return (amount) => (amount >= NEED_PLEDGE ? { ...draw() } : null);
}

/** 每天的排法不一样，但同一天刷新不变。 */
export function ordersFor(day) {
  let seed = [...day].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7);
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  return ORDERS.map((order) => ({ order, key: rng() }))
    .sort((a, b) => a.key - b.key)
    .map(({ order }) => order);
}

export const REWARDS = {
  three: "三张了。行，今天的消息我会看，回不回另说。",
  all: "八张全清。今天你花得像个样子，明天照这个来。",
};

/** 报到第三张、报清全部时各说一句，别的时候不说。 */
export const rewardAt = (count) => (count === ORDERS.length ? REWARDS.all : count === BONUS_AT ? REWARDS.three : null);

export const progressOf = (ids) => {
  const done = ORDERS.filter((order) => ids.includes(order.id));
  return {
    count: done.length,
    left: ORDERS.length - done.length,
    sum: done.reduce((sum, order) => sum + order.amount, 0),
    pending: ORDERS.filter((order) => !ids.includes(order.id)).reduce((sum, order) => sum + order.amount, 0),
  };
};
