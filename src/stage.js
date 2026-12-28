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
