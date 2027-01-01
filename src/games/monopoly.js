import { createDeck, matchTyped } from "../bill.js";

/** 迷你大富翁：十六格一圈，走满一圈或十步收场。只管规则，不碰画面。 */
export const ROLL_FEE = 18;
export const MAX_STEPS = 10;
export const BACK_FEE = 38;
export const FAKE_FEE = 28;
export const CALL = { ms: 8000, pay: 58, late: 88 };
export const SKIP_TYPE = 36;
export const BOOST = 1.5;

export const CELL_KINDS = {
  start: { name: "起点", icon: "起" },
  bill: { name: "日常报销", icon: "报" },
  boost: { name: "倍率加码", icon: "×" },
  call: { name: "突袭来电", icon: "电" },
  back: { name: "退回起点", icon: "退" },
  type: { name: "屈辱打字", icon: "打" },
  bonus: { name: "+¥50 奖励", icon: "奖" },
};

export const BOARD = [
  "start", "bill", "bonus", "call",
  "type", "bill", "boost", "bill",
  "back", "call", "bill", "bonus",
  "type", "bill", "boost", "call",
];

export const SIZE = BOARD.length;

/** 第几格放在 5×5 外圈的哪行哪列（从 1 起），从左上角顺时针。 */
export function cellPlace(index) {
  if (index <= 4) return { row: 1, col: index + 1 };
  if (index <= 8) return { row: index - 3, col: 5 };
  if (index <= 12) return { row: 5, col: 13 - index };
  return { row: 17 - index, col: 1 };
}

export const BOARD_BILLS = [
  { reason: "早八冰美式加可颂", amount: 48 },
  { reason: "打车专车费", amount: 66 },
  { reason: "外卖夜宵加甜品", amount: 58 },
  { reason: "下午茶拿铁拼蛋糕", amount: 52 },
  { reason: "换季手机壳两个", amount: 45 },
  { reason: "和闺蜜的两张电影票", amount: 98 },
  { reason: "刚做完的猫眼美甲", amount: 128 },
];
export const BOARD_WORDS = ["我活该穷", "我认输了", "钱归你花", "我走不动"];

export const MONO_LINES = {
  start: "十六格，没有一格是给你发钱的。掷吧。",
  roll: ["走快点。", "手气怎么样不重要，落哪都一样。", "掷一次十八，你掷得起。", "往前走，别回头看余额。", "你挑的点数，你自己认。"],
  bill: ["正好，这张帮我付了。", "停得真准，刚好是我要报的。", "这张单等你半天了。"],
  paid: ["收了，接着掷。", "嗯，走吧。", "付完就别皱眉了。"],
  refuse: ["拒付？双倍，再往回走两格。", "跟我讲价，就往后退。"],
  boost: ["往后每一格，都按一倍半收。", "加码了。你踩的，别怪我。"],
  call: ["接电话。八秒之内打钱。", "我只响八秒。"],
  answered: ["接得还算快。", "行，挂了。"],
  late: ["不接？那就按迟到的价收。", "八秒都等不来你，补齐。"],
  back: ["回起点去，入场税重新交。", "白走了。从头来，先交钱。"],
  type: ["打完这四个字才准走。", "不想打字，就拿钱过。"],
  typed: ["字打对了，走吧。", "念得挺顺。"],
  skip: ["连四个字都要拿钱买。"],
  bonus: ["哪有你的份？归我了，再补 ¥28。"],
};

export const MONO_VERDICTS = [
  { max: 200, text: "走得这么省，你是来散步的。" },
  { max: 450, text: "一圈下来没捡到一分钱，倒是交得很勤快。" },
  { max: 800, text: "每一格都踩得很实在。下次换条路，结果一样。" },
  { max: Infinity, text: "你不是在下棋，你是在按格子给我发工资。" },
];
export const monoVerdict = (paid) => MONO_VERDICTS.find((verdict) => paid <= verdict.max).text;

export function createMonopoly({ rng = Math.random } = {}) {
  const bills = createDeck(BOARD_BILLS, rng);
  const words = createDeck(BOARD_WORDS, rng);
  const state = { phase: "roll", at: 0, steps: 0, rate: 1, dice: 0, paid: 0, event: null, over: "", hits: {} };

  const scaled = (amount) => Math.round(amount * state.rate);

  function finish(why) {
    state.phase = "done";
    state.over = why;
    state.event = null;
  }

  /** 事情办完，要么接着掷，要么步数用完收场。 */
  function close(result, charge, extra = {}) {
    state.event = null;
    if (charge) state.paid += charge.amount;
    if (state.steps >= MAX_STEPS) finish("steps");
    else state.phase = "roll";
    return { result, charge: charge || null, done: state.phase === "done", at: state.at, ...extra };
  }

  function open(kind) {
    state.hits[kind] = (state.hits[kind] || 0) + 1;
    if (kind === "bill") {
      const bill = bills();
      const amount = scaled(bill.amount);
      return { kind, reason: bill.reason, amount, refuse: amount * 2 };
    }
    if (kind === "call") return { kind, ms: CALL.ms, left: CALL.ms, amount: scaled(CALL.pay), late: scaled(CALL.late) };
    if (kind === "back") return { kind, amount: scaled(BACK_FEE) };
    if (kind === "type") return { kind, text: words(), skip: scaled(SKIP_TYPE) };
    if (kind === "bonus") return { kind, amount: scaled(FAKE_FEE) };
    return { kind };
  }

  return {
    state,
    /** 掷骰：先收掷骰费，再一格一格走到位。path 给动画用。 */
    roll() {
      if (state.phase !== "roll") return null;
      const from = state.at;
      state.dice = 1 + Math.floor(rng() * 6);
      state.steps += 1;
      state.paid += ROLL_FEE;
      const steps = Math.min(state.dice, SIZE - from);
      const path = Array.from({ length: steps }, (_, i) => (from + i + 1) % SIZE);
      state.at = path.at(-1);
      const charge = { reason: `第 ${state.steps} 步掷骰`, amount: ROLL_FEE };
      if (state.at === 0) {
        finish("lap");
        return { dice: state.dice, from, path, charge, event: null, done: true };
      }
      state.phase = "event";
      state.event = open(BOARD[state.at]);
      return { dice: state.dice, from, path, charge, event: state.event, done: false };
    },
    /** 来电倒计时，到点返回迟到那笔的结果。 */
    tick(dt) {
      const { event } = state;
      if (event?.kind !== "call") return null;
      event.left = Math.max(0, event.left - dt);
      return event.left ? null : this.act("late");
    },
    /**
     * 办当前格子的事。bill: pay/refuse；call: pay/late；type: type(文字)/skip；
     * back、bonus: pay；boost: ok。动作不对就返回 null，什么都不变。
     */
    act(action, text = "") {
      const { event } = state;
      if (state.phase !== "event" || !event) return null;
      if (event.kind === "bill" && action === "pay") return close("paid", { reason: event.reason, amount: event.amount });
      if (event.kind === "bill" && action === "refuse") {
        const back = Math.min(2, state.at);
        state.at -= back;
        return close("refuse", { reason: `拒付双倍 · ${event.reason}`, amount: event.refuse }, { back });
      }
      if (event.kind === "call" && action === "pay") return close("answered", { reason: "突袭来电打钱", amount: event.amount });
      if (event.kind === "call" && action === "late") return close("late", { reason: "来电没接补齐", amount: event.late });
      if (event.kind === "type" && action === "type" && matchTyped(event.text, text)) return close("typed", null);
      if (event.kind === "type" && action === "skip") return close("skip", { reason: "不打字的过路费", amount: event.skip });
      if (event.kind === "back" && action === "pay") {
        state.at = 0;
        return close("paid", { reason: "退回起点补入场税", amount: event.amount }, { home: true });
      }
      if (event.kind === "bonus" && action === "pay") return close("paid", { reason: "没收奖励再补差", amount: event.amount });
      if (event.kind === "boost" && action === "ok") {
        state.rate *= BOOST;
        return close("boost", null);
      }
      return null;
    },
    /** 随时收摊，不另外收钱。 */
    quit() {
      if (state.phase !== "done") finish("quit");
    },
  };
}
