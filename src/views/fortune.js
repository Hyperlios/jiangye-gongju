import { phase2 } from "../phase2-copy.js";
import { drawSlip, rareOdds } from "../games/phase2.js";
import { h, button } from "./dom.js";
import { night, box, tag, quote, note, heading, fill, gold } from "./night.js";

export function mountFortune(body, ctx) {
  const { show, close } = night(body, ctx, "fortune");
  const { intro, rerollSteps, slips } = phase2.fortune;
  const { progress, economy, sfx } = ctx;
  const { state } = progress;
  const day = () => economy.state.day;
  const count = () => tag(fill(intro.collectionLabel, { got: state.collected.length }));
  const shrine = () => box("shrine", box("bamboo", ...Array.from({ length: 7 }, (_, i) =>
    h("i", { style: `--tilt:${(i - 3) * 7}deg` })), h("b", {}, "签")), box("offering", "◆　赛 钱　◆"));
  function album() {
    show(box("night-row", count(), button("回到赛钱箱", () => render())),
      box("slip-album", slips.map((s, i) => {
        const known = state.collected.includes(s.id);
        return h("button", { type: "button", disabled: !known, onclick: () => render(s), class: s.category },
          tag(String(i + 1).padStart(2, "0")), h("b", {}, known ? s.title : "未收录"));
      })));
  }
  function render(slip = state.day === day() && slips.find(s => s.id === state.last)) {
    const step = progress.next(day());
    const offer = rerollSteps[step];
    const paper = slip && box("fortune-paper " + slip.category, tag(slip.grade), box("poem", heading(slip.title),
      ...slip.poem.map(p => h("p", {}, p))), box("fortune-rule", "宜　" + slip.goodFor), box("fortune-rule", "忌　" + slip.badFor));
    show(box("night-row", count(), button("签文图鉴", album)),
      box("fortune-floor", paper || shrine(), box("night-panel", tag(slip ? "绛夜批语" : "黑金社 · 御神签"),
        heading(slip ? slip.title : intro.headline), quote(slip ? slip.comment : intro.firstDrawLine),
        note(slip ? offer.taunt : intro.sub), tag(`黑金特签概率 · ${Math.round(rareOdds[step] * 100)}%`),
        gold(offer.btnLabel, async () => {
          const today = day();
          if (progress.next(today) !== step) return render();
          const result = drawSlip(step);
          if (offer.cost) ctx.pay(offer.cost, offer.reason);
          progress.collect(today, result);
          sfx.dice();
          show(box("shaking", shrine(), quote(offer.taunt)));
          await ctx.wait(850);
          if (!ctx.alive()) return;
          sfx.stamp();
          render(result);
        }))));
  }
  render();
  return close;
}
