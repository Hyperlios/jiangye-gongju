import { button, h } from "./dom.js";

/** 三款小游戏共用的战报卡：大字、几行数、一句评语，截屏正好一张。 */
export function reportCard({ art, focus = "50% 20%", game, title, big, rows, verdict, again, home }) {
  return h("article", { class: "report" },
    h("div", { class: "report-art" }, h("img", { src: art, alt: "", style: `object-position:${focus}` })),
    h("div", { class: "report-text" },
      h("small", {}, `绛夜大厅 · ${game}`),
      h("h2", {}, title),
      h("p", { class: "report-big" }, h("span", {}, big.name), h("b", { class: "num" }, big.value)),
      h("ul", { class: "hub-rows" }, rows),
      h("p", { class: "report-verdict" }, verdict),
      h("div", { class: "report-foot" }, button("再来一局", again, "solid"), button("回大厅", home))));
}
