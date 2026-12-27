// 只管「怎么演」：打字机、数字跳涨、加单飘字、账单条。不碰棋局逻辑。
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
    const pause = /[。？！…]/.test(mark) ? 210 : /[，、：]/.test(mark) ? 110 : 30;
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

export function floatCharge(box, entry) {
  const note = document.createElement("div");
  note.className = "charge";
  const amount = document.createElement("b");
  amount.className = "num";
  amount.textContent = `+${formatYuan(entry.amount)}`;
  const why = document.createElement("span");
  why.textContent = `${entry.reason} · ${entry.item}`;
  note.append(amount, why);
  box.append(note);
  while (box.children.length > 3) box.firstElementChild.remove();
  setTimeout(() => note.remove(), 2600);
}

export function billRow({ label, note, count = 1, amount }) {
  const row = document.createElement("li");
  const name = document.createElement("span");
  name.textContent = count > 1 ? `${label} ×${count}` : label;
  const why = document.createElement("small");
  why.textContent = note;
  const price = document.createElement("b");
  price.className = "num";
  price.textContent = formatYuan(amount);
  row.append(name, price, why);
  return row;
}
