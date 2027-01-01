import { formatYuan } from "../bill.js";

/** 造一个元素。文字一律走 textContent，不拼 HTML。 */
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === "class") el.className = value;
    else if (key === "text") el.textContent = value;
    else if (key === "style") el.style.cssText = value;
    else if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
    else el.setAttribute(key, value === true ? "" : value);
  }
  return put(el, ...kids);
}

/** 把元素里的东西换成这些；空位直接略过，不会印出 null。 */
export function put(el, ...kids) {
  el.replaceChildren(...kids.flat().filter((kid) => kid !== null && kid !== undefined && kid !== false));
  return el;
}

export const button = (text, onclick, kind = "") => h("button", { class: `btn ${kind}`.trim(), type: "button", onclick }, text);
export const yuan = (amount) => h("b", { class: "num" }, formatYuan(amount));
export const any = (list) => list[Math.floor(Math.random() * list.length)];
export const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** 一行名目加金额，左右对齐。 */
export const row = (name, value) => h("li", {}, h("span", {}, name), typeof value === "number" ? yuan(value) : h("b", {}, value));

const PATHS = {
  window: "M2 3h17v13H2zM2 7h17M12 9l5 5m0-5-5 5M6 19h16V8",
  scratch: "M2 5h20v14H2zM5 13l6-6M6 17L16 7m-5 10 8-8m-3 8 3-3",
  slot: "M2 6h17v14H2zM5 6V3h11v3M2 10h17M8 10v7m5-7v7M2 17h17M19 14h3V7",
  shield: "M12 2 3 6v6q0 6 9 10 9-4 9-10V6zM8 12l3 3 5-6",
  slip: "M6 2h12v20l-6-3-6 3zM9 6h6M12 9v7",
  clipboard: "M8 5H4v16h16V5h-4M8 3h8v4H8zM8 14h8m-4-4v8",
  receipt: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6",
  photo: "M4 5h16v14H4zM4 15l5-4 4 3 3-2 4 3M15 9h.01",
  stones: "M4 8h16M4 16h16M8 4v16M16 4v16M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 19a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  disc: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 3v18M15 6.5v11M18 9v6",
  clock: "M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l3 2M10 2h4",
  cards: "M4 6l8-2 3 13-8 2zM14 6h6v14h-7",
  dice: "M4 4h16v16H4zM8.5 8.5h.01M15.5 15.5h.01M12 12h.01M15.5 8.5h.01M8.5 15.5h.01",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5M9 15l2 2 4-4",
  brick: "M3 6h18v12H3zM3 12h18M9 6v6M15 12v6",
  seal: "M6 3h9l4 4v14H6zM9 9h6M9 13h3M15.5 18a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
};

export function icon(name) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", PATHS[name]);
  svg.append(path);
  return svg;
}
