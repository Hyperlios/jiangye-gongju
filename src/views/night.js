import { h, put, button } from "./dom.js";
import { CLIPS, mountLoop } from "../live.js";
import { formatYuan } from "../bill.js";

export const yen = formatYuan;
export const box = (cls, ...kids) => h("div", { class: cls }, ...kids);
export const note = text => h("p", { class: "night-note" }, text);
export const quote = text => h("p", { class: "room-line", "aria-live": "polite" }, text);
export const heading = text => h("h2", {}, text);
export const tag = text => h("small", { class: "night-tag" }, text);
export const gold = (label, fn) => button(label, fn, "solid");
export const seal = text => h("strong", { class: "night-seal" }, text);
export const fill = (text, fields) => text.replace(/\{(\w+)\}/g, (_, k) => fields[k]);

// 同时最多挂一支动态立绘和一支小预览，切场、退出时停止播放和订阅。
export function night(body, ctx, id) {
  const root = box("night night-" + id);
  body.append(root);
  let dispose, timer, stopPreview;
  function preview(frame) {
    stopPreview?.();
    stopPreview = frame ? mountLoop(frame, { src: CLIPS.tease, poster: frame.firstChild.src }) : null;
  }
  function show(...nodes) {
    preview(null);
    dispose?.();
    dispose = null;
    put(root, ...nodes);
    const frame = root.querySelector(".night-art");
    if (frame) {
      const poster = frame.firstChild.src;
      dispose = mountLoop(frame, { src: CLIPS[frame.dataset.kind], poster });
    }
    window.scrollTo(0, 0);
  }
  const art = (kind = "tease") => h("div", { class: "night-art", "data-kind": kind },
    h("img", { src: `assets/host-${kind}.jpg`, alt: "绛夜" }));
  const scene = (kind, ...nodes) => show(box("night-scene", art(kind), box("night-panel", ...nodes)));
  const retry = () => button("再来一次", () => ctx.go(id));
  function tick(fn) {
    const start = performance.now();
    const run = () => {
      if (ctx.alive() && fn(performance.now() - start) !== false) timer = requestAnimationFrame(run);
    };
    run();
    return () => cancelAnimationFrame(timer);
  }
  return { root, show, scene, art, retry, tick, preview, close() { cancelAnimationFrame(timer); preview(null); dispose?.(); } };
}
