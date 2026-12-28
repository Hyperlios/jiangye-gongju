// 只管「怎么演」：打字机、数字滚动、账目条。不碰棋局逻辑。
import { formatYuan } from "./bill.js";

const calm = () =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 换掉类名再加回去，让同一个动画能重新播。 */
export function replay(el, name) {
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
}

/** 逐字显示。先把整句排好版再点亮，换行不会跳。点一下立刻说完。 */
export function createTypewriter(el, live) {
  let timer = 0;
  let chars = [];
  let at = 0;

  const finish = () => {
    clearTimeout(timer);
    chars.forEach((span) => span.classList.add("on"));
    at = chars.length;
  };

  const step = () => {
    if (at >= chars.length) return;
    const span = chars[at];
    span.classList.add("on");
    at += 1;
    const mark = span.textContent;
    const pause = /[。？！…]/.test(mark) ? 110 : /[，、：]/.test(mark) ? 50 : 18;
    timer = setTimeout(step, pause);
  };

  return {
    say(text) {
      clearTimeout(timer);
      live.textContent = text;
      el.replaceChildren(
        ...[...text].map((char) => {
          const span = document.createElement("span");
          span.textContent = char;
          return span;
        }),
      );
      chars = [...el.children];
      at = 0;
      if (calm()) finish();
      else step();
    },
    finish,
  };
}

/** 金额滚上去，而不是直接换掉。 */
export function rollTo(el, value, { from = Number(el.dataset.value || 0), ms = 620 } = {}) {
  el.dataset.value = String(value);
  if (calm() || value === from) {
    el.textContent = formatYuan(value);
    return;
  }
  const start = performance.now();
  const run = (now) => {
    if (el.dataset.value !== String(value)) return;
    const t = Math.min(1, Math.max(0, (now - start) / ms));
    const eased = 1 - (1 - t) ** 3;
    el.textContent = formatYuan(from + (value - from) * eased);
    if (t < 1) requestAnimationFrame(run);
  };
  requestAnimationFrame(run);
  replay(el, "bump");
}

/** 一条划出记录：只有名目和数字，没有任何解释。 */
export function billRow({ reason, count = 1, amount }) {
  const row = document.createElement("li");
  const name = document.createElement("span");
  name.textContent = count > 1 ? `${reason} ×${count}` : reason;
  const price = document.createElement("b");
  price.className = "num";
  price.textContent = formatYuan(-amount);
  row.append(name, price);
  return row;
}

/**
 * 突脸表：哪一刻、用哪张立绘、对准哪里、停多久、喊哪一池短句。
 * rank 高的可以打断低的；同级或更低的在画面还占着的时候直接丢掉，不排队。
 */
export const FLASHES = {
  steal: { art: "tease", pool: "flashSteal", ms: 860, rank: 2 },
  smear: { art: "win", pool: "flashSmear", ms: 1050, rank: 4, heavy: true },
  forbid: { art: "tease", pool: "flashForbid", ms: 920, rank: 3, heavy: true },
  fake: { art: "idle", pool: "flashFake", ms: 780, rank: 2 },
  reject: { art: "tease", pool: "flashReject", ms: 820, rank: 3 },
  dare: { art: "idle", pool: "flashDare", ms: 860, rank: 2 },
  death: { art: "win", pool: "flashDeath", ms: 1100, rank: 5, heavy: true },
  gift: { art: "tease", pool: "flashGift", ms: 960, rank: 4, heavy: true },
  coward: { art: "idle", pool: "flashCoward", ms: 760, rank: 2 },
  warn: { art: "idle", pool: "flashWarn", ms: 860, rank: 3 },
  allin: { art: "win", pool: "flashAllin", ms: 1050, rank: 5, heavy: true },
  empty: { art: "win", pool: "flashEmpty", ms: 1100, rank: 5, heavy: true },
  /** 锁定的一种：不点就不退。 */
  final: { art: "win", pool: "flashFinal", lock: true, rank: 9, heavy: true },
};

/**
 * 突脸的状态机，不碰 DOM：idle → flash（到点自己退）或 idle → lock（必须 release）。
 * enter / leave 由外面决定怎么画，later / cancel 默认就是计时器，测试里可以换成假的。
 */
export function createFlash({ enter, leave, later = setTimeout, cancel = clearTimeout }) {
  let current = null;
  let timer = 0;
  let waiters = [];
  const finish = () => {
    if (!current) return;
    cancel(timer);
    current = null;
    leave();
    const done = waiters;
    waiters = [];
    done.forEach((fn) => fn());
  };
  return {
    counts: {},
    get state() {
      return !current ? "idle" : current.lock ? "lock" : "flash";
    },
    get name() {
      return current ? current.name : "";
    },
    /** 触发一次。返回 false 表示画面被更要紧的一张占着，这次不出。 */
    hit(name) {
      const spec = FLASHES[name];
      if (!spec) throw new Error(`没有这种突脸：${name}`);
      if (current && (current.lock || current.rank >= spec.rank)) return false;
      cancel(timer);
      current = { ...spec, name };
      this.counts[name] = (this.counts[name] || 0) + 1;
      enter(current);
      if (!spec.lock) timer = later(finish, spec.ms);
      return true;
    },
    /** 只对锁定的有效：点了才退。 */
    release() {
      if (!current || !current.lock) return false;
      finish();
      return true;
    },
    /** 换局、回标题时强制清场。 */
    clear: finish,
    /** 等画面退干净再递单子，两层文字就不会叠在一起。 */
    idle: () => (current ? new Promise((resolve) => waiters.push(resolve)) : Promise.resolve()),
  };
}
