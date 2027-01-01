import { formatYuan } from "../bill.js";
import { GALLERY, nextUnlock } from "../gallery.js";
import { HUB_LINES } from "../hublines.js";
import { button, h, put, icon } from "./dom.js";

/** 绛夜私密相册：七张，累计交够自己亮，等不及就买断。 */
export function mountGallery(body, ctx) {
  const { economy, dialogs, sfx } = ctx;
  const line = h("p", { class: "room-line", "aria-live": "polite" }, HUB_LINES.gallery);
  const meter = h("i");
  const goal = h("p", { class: "goal" });
  const grid = h("div", { class: "album" });

  function look(item) {
    const set = button("", () => {
      economy.setSnap(item.id);
      sfx.stamp();
      paint();
      label();
      ctx.toast("首页那张换好了。");
    }, "solid");
    const label = () => {
      const on = economy.state.snapImage === item.id;
      set.textContent = on ? "首页正挂着这张" : "设为首页 Snap";
      set.disabled = on;
    };
    label();
    dialogs.note(item.title, [
      h("div", { class: "look" },
        h("img", { src: item.src, alt: `绛夜：${item.title}` }),
        h("div", { class: "look-text" },
          h("h3", {}, item.title),
          item.monologue.map((text, i) => h("p", { style: `--i:${i}` }, text)),
          h("p", { class: "slip-after" }, item.note),
          set)),
    ], { kind: "look-slip" });
  }

  async function open(item) {
    if (economy.state.unlockedGallery.includes(item.id)) return look(item);
    if (economy.balance < item.price) return dialogs.guide({ line: `${HUB_LINES.locked}买断要 ${formatYuan(item.price)}，你没这么多。` });
    const yes = await dialogs.bill({
      title: "相册买断",
      line: "等不及就拿钱开。一次付清，以后随便看。",
      reason: `《${item.title}》`,
      amount: item.price,
      yes: "买断",
      no: "再攒攒",
    });
    if (!yes || !ctx.alive() || !economy.buyGallery(item.id)) return;
    sfx.confirm();
    sfx.drain(item.price);
    paint();
    look(item);
  }

  function paint() {
    const { totalTribute, unlockedGallery, snapImage } = economy.state;
    const next = nextUnlock(totalTribute, unlockedGallery);
    meter.style.transform = `scaleX(${next ? next.rate : 1})`;
    goal.textContent = next
      ? `累计已交 ${formatYuan(totalTribute)}，再交 ${formatYuan(next.left)} 点亮《${next.item.title}》`
      : "七张全亮。再往后，没有了。";
    put(grid, ...GALLERY.map((item, i) => {
      const lit = unlockedGallery.includes(item.id);
      return h("button", { class: `plate ${lit ? "lit" : "shut"}`, type: "button", onclick: () => open(item), "aria-label": lit ? `看大图：${item.title}` : `未解锁：累计交 ${formatYuan(item.need)} 或 ${formatYuan(item.price)} 买断` },
        h("img", { src: item.src, alt: "", loading: "lazy", style: `object-position:${item.focus}` }),
        h("small", { class: "plate-no num" }, `${i + 1}/7`),
        lit
          ? h("span", { class: "plate-foot" }, h("strong", {}, item.title), snapImage === item.id ? h("em", {}, "首页在挂") : null)
          : h("span", { class: "plate-lock" }, icon("lock"),
            h("strong", {}, `累计 ${formatYuan(item.need)} 自动亮`),
            h("em", {}, `或 ${formatYuan(item.price)} 买断`)));
    }));
  }

  body.append(
    h("header", { class: "room-head" }, h("h2", {}, "绛夜私密相册"), line, h("div", { class: "hub-bar" }, meter), goal),
    grid,
  );
  paint();
  return economy.on(paint);
}
