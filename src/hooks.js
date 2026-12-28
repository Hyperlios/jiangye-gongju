/**
 * 三个钩子的规则：再来的人、交出去的退出键、十秒来电；外加按余额换的三段话。
 * 只有纯计算，不碰页面，也不碰钱。
 */

// ---------- 再来的人 ----------

/** 坐下来过一次就算。输光的、半路跑掉的都算。 */
export const isReturning = (visits) => Number(visits) >= 1;

// ---------- 退出键 ----------

/** 中盘才来要，一局只要一次。黑白棋的手数多，问得晚一点。 */
export const KEY_AT = { gomoku: 4, othello: 10 };

export const keyDue = ({ mode, hostMoves, state }) => state === "held" && hostMoves >= KEY_AT[mode];

/** held 在玩家手里 → asked 她来要了 → given 交了 / kept 没敢交。 */
export function answerKey(state, agreed) {
  if (state !== "asked") return state;
  return agreed ? "given" : "kept";
}

/**
 * 点顶栏的「离开」会怎样：交出去之后，对局里只换来一句嘲讽。
 * 角落的「紧急离席」不走这里，任何时候都直接离开。
 */
export const quitAction = ({ state, over }) => (state === "given" && !over ? "sneer" : "leave");

// ---------- 十秒来电 ----------

export const CALL_SECONDS = 10;
export const CALL_AT = { gomoku: 6, othello: 17 };

export const callDue = ({ mode, hostMoves, seen }) => !seen && hostMoves >= CALL_AT[mode];

/** amount 是接了要交的数，不接就翻倍。 */
export function createCall(amount, seconds = CALL_SECONDS) {
  return { amount, missed: amount * 2, total: seconds * 1000, spent: 0, state: "ringing" };
}

/** 往前走 ms 毫秒。划款单开着的时候 paused，不走字。 */
export function tickCall(call, ms, paused = false) {
  if (call.state !== "ringing" || paused) return call.state;
  call.spent = Math.min(call.total, call.spent + Math.max(0, ms));
  if (call.spent >= call.total) call.state = "missed";
  return call.state;
}

export const callLeft = (call) => Math.ceil((call.total - call.spent) / 1000);

export function takeCall(call) {
  if (call.state === "ringing") call.state = "taken";
  return call.state === "taken";
}

// ---------- 越陷越深的三段话 ----------

/** 余额还剩七成以上、两成到七成、两成以下（透支也在这一段）。 */
export function slopeOf({ balance, opening }) {
  const left = balance / opening;
  return left > 0.7 ? "slopeEarly" : left >= 0.2 ? "slopeMid" : "slopeLate";
}
