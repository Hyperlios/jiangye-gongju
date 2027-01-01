import { mountLoop } from "../live.js";
import { h } from "./dom.js";

/** 看大图：相册和首页拍立得共用。有动态版的直接循环放，放不了就是那张静图。 */
export async function openLook(item, { dialogs, foot }) {
  const frame = h("div", { class: `look-frame${item.video ? " has-live" : ""}` },
    h("img", { src: item.src, alt: `绛夜：${item.title}` }),
    item.video ? h("i", { class: "live-tag" }, "LIVE") : null);
  const closed = dialogs.note(item.title, [
    h("div", { class: "look" },
      frame,
      h("div", { class: "look-text" },
        h("h3", {}, item.title),
        item.monologue.map((text, i) => h("p", { style: `--i:${i}` }, text)),
        h("p", { class: "slip-after" }, item.note),
        foot)),
  ], { kind: "look-slip" });
  const stop = item.video ? mountLoop(frame, { src: item.video, poster: item.src }) : null;
  await closed;
  stop?.();
}
