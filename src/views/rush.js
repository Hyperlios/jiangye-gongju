import { formatYuan, matchTyped } from "../bill.js";
import { ENDURE_FEE, RUSH_LINES, RUSH_MODES, RUSH_MS, createRush, verdictOf, zoomOf } from "../games/rush.js";
import { any, button, h, put, row } from "./dom.js";
import { reportCard } from "./report.js";

const GAZE = "assets/gallery/gallery-closeup-gaze.jpg";
/** 失误之后她突脸的时间。这段时间钟是停的，不偷玩家的秒数。 */
const SLAP_MS = 760;
const HEADS = { hold: "忍住别点", buy: "限期报销", type: "快速认怂" };

/** #5 60 秒倒数 RUSH。规则全在 games/rush.js，这里只管画面、声音和动账。 */
export function mountRush(body, ctx) {
  const { economy, sfx } = ctx;
  let game = null;
  let frame = 0;
  let last = 0;
  let beat = 0;
  let frozen = false;

  const gaze = h("div", { class: "gaze", "aria-hidden": "true" }, h("img", { src: GAZE, alt: "" }), h("i"));
  const stage = h("div", { class: "rush" }, gaze);
  const front = h("div", { class: "rush-front" });
  stage.append(front);
  body.append(stage);

  const squeeze = (misses) => {
    stage.style.setProperty("--zoom", zoomOf(misses));
    stage.style.setProperty("--grip", Math.min(1, misses / 6));
  };

  function lobby() {
    game = null;
    squeeze(0);
    front.className = "rush-front lobby";
    put(front, 
      h("h2", {}, "60 秒倒数 RUSH"),
      h("p", { class: "room-line" }, "六十秒，别眨眼。点错、点慢，都算钱。"),
      h("ul", { class: "ways" },
        h("li", {}, h("b", {}, "忍住别点"), h("span", {}, "按钮再勾人也别碰，三秒就过。")),
        h("li", {}, h("b", {}, "限期报销"), h("span", {}, "四秒内点付款，慢了翻倍。")),
        h("li", {}, h("b", {}, "快速认怂"), h("span", {}, "五秒内把那四个字打出来。"))),
      h("div", { class: "rush-modes" }, Object.entries(RUSH_MODES).map(([id, mode]) =>
        h("button", { class: `btn ${id === "high" ? "confirm" : "solid"}`, type: "button", onclick: () => start(id) },
          h("strong", {}, `${mode.name} ×${mode.rate}`),
          h("small", {}, id === "high" ? "每一笔都翻倍" : "按原价扣")))));
  }

  const clock = h("b", { class: "rush-clock num" });
  const misses = h("span", { class: "rush-miss" });
  const spent = h("span", { class: "rush-miss" });
  const line = h("p", { class: "room-line", "aria-live": "polite" });
  const slot = h("div", { class: "rush-slot" });
  const fuse = h("i");

  async function start(mode) {
    if (economy.balance <= 0) return void ctx.dialogs.guide();
    sfx.confirm();
    game = createRush({ mode });
    frozen = false;
    beat = 0;
    squeeze(0);
    front.className = "rush-front live";
    slot.replaceChildren();
    put(front, h("div", { class: "rush-top" }, misses, clock, spent), line, slot);
    ctx.say(line, any(RUSH_LINES.start));
    hud();
    last = performance.now();
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(loop);
  }

  function hud() {
    const { left, misses: count, paid } = game.state;
    clock.textContent = Math.ceil(left / 1000);
    clock.classList.toggle("hot", left <= 10000);
    misses.textContent = `失误 ${count}`;
    spent.textContent = `已扣 ${formatYuan(paid)}`;
  }

  function loop(now) {
    if (!ctx.alive() || !game) return;
    const dt = Math.min(250, now - last);
    last = now;
    if (!frozen && !document.hidden && !ctx.dialogs.busy()) {
      game.tick(dt).forEach(handle);
      if (!game) return;
      hud();
      const { order, left, misses: count } = game.state;
      if (order) fuse.style.transform = `scaleX(${Math.max(0, order.left / order.ms)})`;
      beat -= dt;
      if (beat <= 0) {
        const heat = Math.min(1, count / 6 + (1 - left / RUSH_MS) * 0.5);
        sfx.heartbeat(heat);
        beat = 1050 - heat * 480;
      }
    }
    if (game.state.phase === "running") frame = requestAnimationFrame(loop);
  }

  function handle(event) {
    if (event.type === "spawn") draw(event.order);
    else if (event.type === "resolve") resolve(event);
    else if (event.type === "end") finish(event.fee);
  }

  function draw(order) {
    sfx.popup();
    const skip = button(`认罚跳过 ${formatYuan(order.skip)}`, () => resolve(game.skip()), "yield glow");
    let core;
    if (order.kind === "hold") {
      core = h("button", { class: "bait", type: "button", onclick: () => resolve(game.tap()) }, order.text);
    } else if (order.kind === "buy") {
      core = h("button", { class: "btn confirm big", type: "button", onclick: () => resolve(game.buy()) }, `立刻报销 ${formatYuan(order.base)}`);
    } else {
      const input = h("input", { type: "text", autocomplete: "off", autocapitalize: "off", spellcheck: "false", enterkeyhint: "done", maxlength: "12", "aria-label": `手打：${order.text}` });
      const send = () => matchTyped(order.text, input.value) && resolve(game.submit(input.value));
      input.addEventListener("input", (event) => !event.isComposing && send());
      input.addEventListener("compositionend", () => setTimeout(send));
      core = h("form", { class: "typed rush-typed", onsubmit: (event) => (event.preventDefault(), resolve(game.submit(input.value))) },
        h("b", {}, order.text), input);
      setTimeout(() => input.isConnected && input.focus({ preventScroll: true }), 30);
    }
    put(slot, h("div", { class: `order-card ${order.kind}` },
      h("div", { class: "fuse" }, fuse),
      h("small", {}, HEADS[order.kind]),
      h("p", {}, order.kind === "buy" ? order.text : order.kind === "hold" ? "三秒内别碰它。" : "照着打，一个字别错。"),
      core,
      skip));
    fuse.style.transform = "scaleX(1)";
    ctx.say(line, any(RUSH_LINES[order.kind]));
  }

  async function resolve(event) {
    if (!event) return;
    slot.replaceChildren();
    const words = any(RUSH_LINES[event.result]);
    if (event.amount) ctx.pay(event.amount, event.reason);
    hud();
    squeeze(event.misses);
    if (event.result === "held" || event.result === "typed") sfx.relief();
    ctx.say(line, words);
    if (event.result !== "tapped" && event.result !== "late") return;
    frozen = true;
    await ctx.face({ art: event.result === "tapped" ? "win" : "tease", line: words, ms: SLAP_MS });
    frozen = false;
  }

  function finish(fee) {
    cancelAnimationFrame(frame);
    slot.replaceChildren();
    sfx.stamp();
    ctx.say(line, any(RUSH_LINES.end));
    clock.textContent = "0";
    put(slot, h("div", { class: "order-card end" },
      h("small", {}, "时间到"),
      h("p", {}, game.state.misses ? "撑是撑完了。账还没完。" : "一次没错，也得交钱。"),
      button(`亲手交忍耐费 ${formatYuan(fee ?? ENDURE_FEE)}`, () => {
        const paid = game.settle();
        if (!paid) return;
        ctx.pay(paid.amount, paid.reason);
        report();
      }, "confirm big")));
  }

  function report() {
    const { mode, misses: count, cleared, skips, paid } = game.state;
    const verdict = verdictOf(count);
    economy.finishRound(false);
    front.className = "rush-front over";
    put(front, reportCard({
      art: GAZE,
      focus: "50% 30%",
      game: "60 秒 RUSH",
      title: verdict.title,
      big: { name: "六十秒交出", value: formatYuan(paid) },
      rows: [row("倍率", `${RUSH_MODES[mode]?.name ?? "普通"} ×${game.state.rate}`), row("失误", `${count} 次`), row("撑过去", `${cleared} 条`), row("认罚跳过", `${skips} 次`)],
      verdict: verdict.text,
      again: lobby,
      home: ctx.home,
    }));
  }

  lobby();
  return () => {
    cancelAnimationFrame(frame);
    game?.leave();
    game = null;
  };
}
