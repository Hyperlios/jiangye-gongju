import { formatYuan } from "../bill.js";
import { MIND_LINES, ROUNDS, createMindgame, mindVerdict } from "../games/mindgame.js";
import { any, button, h, put, row } from "./dom.js";
import { reportCard } from "./report.js";

const ARTS = ["tease", "idle", "win", "gaze", "tease"];

/** #6 绛夜猜心：两张牌，翻哪张都是账单。 */
export function mountMindgame(body, ctx) {
  const { economy, sfx } = ctx;
  let game = null;
  const art = h("div", { class: "mind-art", "aria-hidden": "true" }, h("img", { src: "assets/host-tease.jpg", alt: "" }));
  const front = h("div", { class: "mind-front" });
  const wrap = h("div", { class: "mind" }, art, front);
  body.append(wrap);

  function start() {
    if (economy.balance <= 0) return void ctx.dialogs.guide();
    game = createMindgame();
    wrap.classList.remove("over");
    deal(MIND_LINES.start);
  }

  function lobby() {
    wrap.classList.remove("over");
    put(front, h("div", { class: "mind-lobby" },
      h("h2", {}, "绛夜猜心"),
      h("p", { class: "room-line" }, "五道题，每题两张牌。你挑，我收。"),
      h("p", { class: "slip-after" }, "一局一分钟。翻开以后，钱要你自己按。"),
      button("坐下来猜", start, "confirm big")));
  }

  function deal(opening) {
    const { index, times } = game.state;
    const question = game.question;
    const line = h("p", { class: "room-line", "aria-live": "polite" });
    const foot = h("div", { class: "mind-foot" });
    const cards = question.options.map((option, side) =>
      h("button", { class: "flip", type: "button", onclick: () => choose(side) },
        h("span", { class: "flip-in" },
          h("span", { class: "flip-front" }, h("i", { "aria-hidden": "true" }, side ? "右" : "左"), h("strong", {}, option.label)),
          h("span", { class: "flip-back", "aria-hidden": "true" }))));

    async function choose(side) {
      const reveal = game.choose(side);
      if (!reveal) return;
      cards.forEach((card, i) => {
        card.disabled = true;
        card.classList.toggle("mine", i === side);
        put(card.querySelector(".flip-back"),
          h("em", {}, i === side ? "你挑的" : "另一张"),
          h("strong", {}, reveal.flips[i]),
          i === side && reveal.amount ? h("b", { class: "num" }, formatYuan(reveal.amount)) : null);
      });
      sfx.snap();
      cards[side].classList.add("open");
      await ctx.wait(420);
      if (!ctx.alive()) return;
      await ctx.face({ art: ARTS[index], line: reveal.line, ms: 1100 });
      if (!ctx.alive()) return;
      cards[1 - side].classList.add("open");
      sfx.snap();
      ctx.say(line, reveal.line);
      put(foot, 
        reveal.amount
          ? h("p", { class: "mind-bill" }, h("span", {}, reveal.reason), reveal.doubled ? h("em", {}, "翻倍") : null)
          : h("p", { class: "mind-bill" }, h("span", {}, "这轮先不收，下一轮翻倍")),
        button(reveal.amount ? `亲手确认 ${formatYuan(reveal.amount)}` : "行，翻倍就翻倍", () => settle(foot, line), "confirm big"));
    }

    put(front, 
      h("div", { class: "mind-top" },
        h("span", {}, `第 ${index + 1}/${ROUNDS} 题`),
        h("div", { class: "pips", "aria-hidden": "true" }, Array.from({ length: ROUNDS }, (_, i) => h("i", { class: i < index ? "gone" : i === index ? "on" : "" }))),
        h("span", {}, `已交 ${formatYuan(game.state.paid)}`)),
      h("h2", { class: "mind-ask" }, question.ask),
      times > 1 ? h("p", { class: "mind-times" }, "上一轮你自己赌的，这题翻倍") : null,
      h("div", { class: "flips" }, cards),
      line,
      foot);
    ctx.say(line, opening);
  }

  async function settle(foot, line) {
    const bill = game.settle();
    if (!bill) return;
    foot.replaceChildren();
    if (bill.amount) ctx.pay(bill.amount, bill.reason);
    else sfx.stamp();
    if (bill.after) {
      ctx.say(line, bill.after);
      await ctx.wait(1700);
    } else await ctx.wait(620);
    if (!ctx.alive()) return;
    if (bill.done) report();
    else deal(game.state.times > 1 ? MIND_LINES.double : any(MIND_LINES.next));
  }

  function report() {
    const { paid, history } = game.state;
    economy.finishRound(false);
    sfx.stamp();
    wrap.classList.add("over");
    put(front, reportCard({
      art: "assets/host-win.jpg",
      focus: "50% 8%",
      game: "猜心战报卡",
      title: `猜对 0/${ROUNDS}`,
      big: { name: "被耍走", value: formatYuan(paid) },
      rows: history.map((entry, i) => row(`第 ${i + 1} 题 · 挑了${entry.side ? "右边" : "左边"}`, entry.amount || "记到下一题")),
      verdict: mindVerdict(paid),
      again: start,
      home: ctx.home,
    }));
  }

  lobby();
  return () => {
    game = null;
  };
}
