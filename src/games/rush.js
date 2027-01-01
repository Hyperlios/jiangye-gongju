import { createDeck, matchTyped } from "../bill.js";

/** 六十秒倒数。只管规则和计时，画面、声音、扣款由外面接事件去做。 */
export const RUSH_MS = 60000;
export const RUSH_MODES = {
  normal: { name: "普通", rate: 1 },
  high: { name: "高压", rate: 2 },
};
export const ENDURE_FEE = 52;
export const ZOOM = { step: 0.08, max: 6 };

/** ms 是限时，base 是正常价，miss 是失误价，skip 是一键屈服的价（都还没乘倍率）。 */
export const ORDERS = {
  hold: { ms: 3000, base: 0, miss: 48, skip: 96 },
  buy: { ms: 4000, base: 38, miss: 76, skip: 76 },
  type: { ms: 5000, base: 0, miss: 76, skip: 76 },
};
export const SPAWN = { first: 1500, min: 4000, max: 6000, rest: 700 };

export const BAITS = ["点我认怂", "点一下就好", "我准你点", "点这里她会笑", "手都伸过来了", "憋着不难受吗"];
export const BILLS = ["奶茶加料", "停车超时费", "外卖配送费", "视频会员续费", "快递到付", "便利店零食"];
export const WORDS = ["我是废物", "我愿意交", "我认怂了", "钱都给你", "我忍不住", "我不敢了"];

export const RUSH_LINES = {
  start: ["六十秒。你能撑住一半，我都算你厉害。", "看着我，手别抖。"],
  hold: ["三秒，别碰它。", "忍着。就三秒。", "你敢点，我就敢收。"],
  buy: ["四秒之内报掉它。", "快点，我不喜欢等。", "看见就付，别算。"],
  type: ["五秒，把这四个字打出来。", "打字。别错。", "嘴硬没用，手打。"],
  held: ["忍住了，难得。", "这次手还算老实。", "下一个可没这么好忍。"],
  tapped: ["三秒都忍不住。", "让你别点，你偏点。", "手比脑子快，钱包替你疼。"],
  paid: ["付得挺快，练过？", "嗯，这张收了。", "早这样不就省事了。"],
  typed: ["打得很熟，平时没少练。", "四个字，你认得真快。", "行，这句我信。"],
  late: ["晚了，双倍。", "超时。我说过我不等人。", "慢成这样，活该多付。"],
  skip: ["直接交双倍，省得你丢人。", "撑都不撑，你倒是痛快。", "怕了就付钱，这点你懂事。"],
  end: ["撑完了？那也得付忍耐费。", "六十秒到了。别急着喘，还有一笔。"],
};

export const VERDICTS = [
  { max: 0, title: "一次没错", text: "一次没错也照样付钱。你练得再好，钱还是我的。" },
  { max: 2, title: "勉强能看", text: "错得不多，付得不少。下次开高压给我看看。" },
  { max: 5, title: "手比脑子快", text: "让你忍你点，让你快你慢。你这双手是替我长的。" },
  { max: Infinity, title: "一分钟都撑不住", text: "六十秒错成这样，你平时是怎么上班的。" },
];
export const verdictOf = (misses) => VERDICTS.find((verdict) => misses <= verdict.max);

export const zoomOf = (misses) => 1 + Math.min(ZOOM.max, misses) * ZOOM.step;

export function createRush({ mode = "normal", rng = Math.random } = {}) {
  const { rate } = RUSH_MODES[mode] || RUSH_MODES.normal;
  const kinds = createDeck(["hold", "hold", "buy", "buy", "type"], rng);
  const baits = createDeck(BAITS, rng);
  const bills = createDeck(BILLS, rng);
  const words = createDeck(WORDS, rng);
  const state = {
    mode,
    rate,
    phase: "running",
    left: RUSH_MS,
    order: null,
    nextAt: SPAWN.first,
    misses: 0,
    cleared: 0,
    skips: 0,
    paid: 0,
  };

  const elapsed = () => RUSH_MS - state.left;

  function spawn() {
    const kind = kinds();
    const spec = ORDERS[kind];
    const text = kind === "hold" ? baits() : kind === "buy" ? bills() : words();
    state.order = {
      kind,
      text,
      ms: spec.ms,
      left: spec.ms,
      base: spec.base * rate,
      miss: spec.miss * rate,
      skip: spec.skip * rate,
    };
    state.nextAt = elapsed() + SPAWN.min + rng() * (SPAWN.max - SPAWN.min);
    return { type: "spawn", order: state.order };
  }

  /** 收掉当前指令。amount 为零就是白过。 */
  function close(result, amount, reason) {
    const { order } = state;
    state.order = null;
    state.nextAt = Math.max(state.nextAt, elapsed() + SPAWN.rest);
    if (result === "tapped" || result === "late") state.misses += 1;
    else if (result === "skip") state.skips += 1;
    else state.cleared += 1;
    state.paid += amount;
    return { type: "resolve", result, kind: order.kind, text: order.text, amount, reason, misses: state.misses };
  }

  const active = (kind) => state.phase === "running" && state.order?.kind === kind;

  return {
    state,
    /** 推进 dt 毫秒，返回这段时间里发生的事。 */
    tick(dt) {
      if (state.phase !== "running") return [];
      const events = [];
      state.left = Math.max(0, state.left - dt);
      if (state.order) {
        state.order.left = Math.max(0, state.order.left - dt);
        if (!state.order.left) {
          const { kind, miss, text } = state.order;
          events.push(
            kind === "hold"
              ? close("held", 0, "")
              : close("late", miss, kind === "buy" ? `超时双倍 · ${text}` : "认怂太慢罚双倍"),
          );
        }
      }
      if (!state.left) {
        state.order = null;
        state.phase = "fee";
        events.push({ type: "end", fee: ENDURE_FEE * rate });
        return events;
      }
      if (!state.order && elapsed() >= state.nextAt && state.left > 3200) events.push(spawn());
      return events;
    },
    tap: () => (active("hold") ? close("tapped", state.order.miss, "手贱点了诱饵") : null),
    buy: () => (active("buy") ? close("paid", state.order.base, `限时报销 · ${state.order.text}`) : null),
    submit: (text) => (active("type") && matchTyped(state.order.text, text) ? close("typed", 0, "") : null),
    skip: () => (state.phase === "running" && state.order ? close("skip", state.order.skip, "屈服捷径 · 双倍认罚") : null),
    /** 最后那笔忍耐费，玩家亲手点了才算。 */
    settle() {
      if (state.phase !== "fee") return null;
      state.phase = "done";
      const amount = ENDURE_FEE * rate;
      state.paid += amount;
      return { type: "fee", amount, reason: "六十秒忍耐费" };
    },
    /** 中途走人，不再扣钱。 */
    leave() {
      state.phase = "left";
      state.order = null;
    },
  };
}
