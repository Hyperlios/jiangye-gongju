import { formatYuan, matchTyped } from "../bill.js";
import { BOARD, CALL, CELL_KINDS, MAX_STEPS, MONO_LINES, ROLL_FEE, SIZE, cellPlace, createMonopoly, monoVerdict } from "../games/monopoly.js";
import { any, button, h, put, row } from "./dom.js";
import { reportCard } from "./report.js";

/** 骰子六面各转到正面要的角度。 */
const TURN = { 1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0], 5: [0, 90], 6: [0, 180] };
const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
const ROLL_MS = 820;
const HOP_MS = 190;

/** #7 堕落迷你大富翁：外圈十六格，中间是掷骰台。 */
export function mountMonopoly(body, ctx) {
  const { economy, sfx } = ctx;
  let game = null;
  let busy = false;
  let frame = 0;
  let last = 0;
  let spins = 0;

  const wrap = h("div", { class: "mono" });
  body.append(wrap);

  const cells = BOARD.map((kind, i) => {
    const { row: r, col } = cellPlace(i);
    const { name, icon } = CELL_KINDS[kind];
    return h("div", { class: `cell ${kind}`, style: `grid-area:${r}/${col}`, "data-at": i }, h("i", { "aria-hidden": "true" }, icon), h("span", {}, name));
  });
  const token = h("div", { class: "token", "aria-hidden": "true" }, h("i"));
  const cube = h("div", { class: "cube" }, [1, 2, 3, 4, 5, 6].map((n) =>
    h("div", { class: `face f${n}` }, PIPS[n].map((spot) => h("i", { style: `grid-area:${Math.ceil(spot / 3)}/${((spot - 1) % 3) + 1}` })))));
  const dice = h("div", { class: "dice", role: "img", "aria-label": "骰子" }, cube);
  const line = h("p", { class: "room-line", "aria-live": "polite" });
  const meta = h("p", { class: "mono-meta" });
  const desk = h("div", { class: "mono-desk" });
  const core = h("div", { class: "mono-core" },
    h("div", { class: "mono-face", "aria-hidden": "true" }, h("img", { src: "assets/host-tease.jpg", alt: "" })),
    meta, line, dice, desk);
  const board = h("div", { class: "mono-board" }, cells, token, core);

  function place(at) {
    const { row: r, col } = cellPlace(at);
    token.style.setProperty("--r", r - 1);
    token.style.setProperty("--c", col - 1);
    cells.forEach((cell, i) => cell.classList.toggle("here", i === at));
  }

  function start() {
    game = createMonopoly();
    busy = false;
    wrap.className = "mono";
    put(wrap, board);
    place(0);
    ctx.say(line, MONO_LINES.start);
    hud();
    ready();
  }

  function hud() {
    const { steps, rate, paid } = game.state;
    put(meta, 
      h("span", {}, `第 ${steps}/${MAX_STEPS} 步`),
      h("span", { class: rate > 1 ? "hot" : "" }, `倍率 ×${Number(rate.toFixed(2))}`),
      h("span", {}, `已交 ${formatYuan(paid)}`));
  }

  function ready() {
    put(desk, 
      button(`交 ${formatYuan(ROLL_FEE)} 掷骰`, roll, "confirm big"),
      button("结算走人", finish, "quiet"));
  }

  async function walk(path) {
    for (const at of path) {
      place(at);
      token.classList.remove("hop");
      void token.offsetWidth;
      token.classList.add("hop");
      sfx.place();
      await ctx.wait(HOP_MS);
      if (!ctx.alive()) return;
    }
  }

  async function roll() {
    if (busy) return;
    if (economy.balance < ROLL_FEE) return void ctx.dialogs.guide();
    const move = game.roll();
    if (!move) return;
    busy = true;
    ctx.pay(move.charge.amount, move.charge.reason);
    hud();
    put(desk, h("p", { class: "slip-after" }, "骰子在滚"));
    ctx.say(line, any(MONO_LINES.roll));
    spins += 2;
    const [x, y] = TURN[move.dice];
    cube.style.transform = `rotateX(${x + 360 * spins}deg) rotateY(${y + 360 * spins}deg)`;
    dice.setAttribute("aria-label", `骰子 ${move.dice} 点`);
    dice.classList.remove("toss");
    void dice.offsetWidth;
    dice.classList.add("toss");
    sfx.dice();
    await ctx.wait(ROLL_MS);
    if (!ctx.alive()) return;
    await walk(move.path);
    if (!ctx.alive()) return;
    busy = false;
    if (move.event) await land(move.event);
    else if (move.done) finish();
    else ready();
  }

  async function land(event) {
    const words = any(MONO_LINES[event.kind]).replace("¥28", formatYuan(event.amount ?? 0));
    cells[game.state.at].classList.add("hit");
    setTimeout(() => cells.forEach((cell) => cell.classList.remove("hit")), 700);
    hud();
    ctx.say(line, words);
    if (event.kind === "bonus" || event.kind === "back") {
      await ctx.face({ art: event.kind === "bonus" ? "win" : "tease", line: words, ms: 1100 });
      if (!ctx.alive()) return;
    }
    const act = (action, text) => () => after(action, game.act(action, text));
    const title = (name, amount) => h("p", { class: "mono-bill" }, h("span", {}, name), amount ? h("b", { class: "num" }, formatYuan(amount)) : null);
    if (event.kind === "bill") {
      put(desk, title(event.reason, event.amount),
        button(`付 ${formatYuan(event.amount)}`, act("pay"), "confirm"),
        button(`拒付 · 罚 ${formatYuan(event.refuse)} 退 2 格`, act("refuse"), "quiet"));
    } else if (event.kind === "boost") {
      sfx.slam(false);
      put(desk, title(`往后每格 ×${Number(game.state.rate.toFixed(2))}`), button("认了，继续", act("ok"), "solid"));
    } else if (event.kind === "back") {
      put(desk, title("重新入场税", event.amount), button(`回起点，交 ${formatYuan(event.amount)}`, act("pay"), "confirm"));
    } else if (event.kind === "bonus") {
      put(desk, title("福利没收手续费", event.amount), button(`补交 ${formatYuan(event.amount)}`, act("pay"), "confirm"));
    } else if (event.kind === "type") {
      const input = h("input", { type: "text", autocomplete: "off", autocapitalize: "off", spellcheck: "false", enterkeyhint: "done", maxlength: "12", "aria-label": `手打：${event.text}` });
      const send = () => matchTyped(event.text, input.value) && act("type", input.value)();
      input.addEventListener("input", (e) => !e.isComposing && send());
      input.addEventListener("compositionend", () => setTimeout(send));
      put(desk, 
        h("form", { class: "typed", onsubmit: (e) => (e.preventDefault(), send()) }, h("b", {}, event.text), input),
        button(`不打了，交 ${formatYuan(event.skip)}`, act("skip"), "quiet"));
    } else if (event.kind === "call") {
      const fuse = h("i");
      const secs = h("b", { class: "num" }, String(CALL.ms / 1000));
      put(desk, 
        h("p", { class: "mono-bill calling" }, h("span", {}, "绛夜来电"), secs),
        h("div", { class: "fuse" }, fuse),
        button(`接，交 ${formatYuan(event.amount)}`, act("pay"), "confirm"),
        h("p", { class: "slip-after" }, `不接按 ${formatYuan(event.late)} 收`));
      ring(fuse, secs);
    }
  }

  function ring(fuse, secs) {
    let shown = CALL.ms / 1000;
    last = performance.now();
    sfx.callTick(shown);
    const loop = (now) => {
      if (!ctx.alive() || game?.state.event?.kind !== "call") return;
      const dt = Math.min(250, now - last);
      last = now;
      if (!document.hidden && !ctx.dialogs.busy()) {
        const late = game.tick(dt);
        if (late) return void after("late", late);
        const { left, ms } = game.state.event;
        fuse.style.transform = `scaleX(${left / ms})`;
        const sec = Math.ceil(left / 1000);
        if (sec !== shown) {
          shown = sec;
          secs.textContent = sec;
          sfx.callTick(sec);
        }
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
  }

  async function after(action, outcome) {
    if (!outcome || busy) return;
    cancelAnimationFrame(frame);
    busy = true;
    if (outcome.charge) ctx.pay(outcome.charge.amount, outcome.charge.reason);
    hud();
    desk.replaceChildren();
    const pool = MONO_LINES[outcome.result] ?? MONO_LINES.paid;
    const words = any(Array.isArray(pool) ? pool : [pool]);
    if (action !== "ok" && outcome.result !== "bonus" && outcome.result !== "back") ctx.say(line, words);
    if (outcome.result === "refuse" || outcome.result === "late") {
      await ctx.face({ art: "tease", line: words, ms: 900 });
      if (!ctx.alive()) return;
    }
    if (game.state.at !== Number(board.querySelector(".here")?.dataset.at)) {
      await walk([game.state.at]);
      if (!ctx.alive()) return;
    }
    await ctx.wait(260);
    if (!ctx.alive()) return;
    busy = false;
    if (outcome.done) finish();
    else ready();
  }

  function finish() {
    if (busy || !game) return;
    cancelAnimationFrame(frame);
    game.quit();
    const { paid, steps, rate, over, hits } = game.state;
    if (!steps) return ctx.home();
    economy.finishRound(false);
    sfx.stamp();
    const count = Array.isArray(hits) ? hits.length : Object.values(hits ?? {}).reduce((sum, n) => sum + n, 0) || Number(hits) || 0;
    wrap.className = "mono over";
    put(wrap, reportCard({
      art: "assets/host-win.jpg",
      focus: "50% 8%",
      game: "迷你大富翁",
      title: over === "lap" ? "走完一圈，一分没赚" : over === "quit" ? "走到一半就结账" : "十步走完，口袋空了",
      big: { name: "这一圈交出", value: formatYuan(paid) },
      rows: [row("掷骰", `${steps} 次`), row("踩坑", `${count} 格`), row("最高倍率", `×${Number(rate.toFixed(2))}`), row("捡到的福利", "¥0")],
      verdict: monoVerdict(paid),
      again: start,
      home: ctx.home,
    }));
  }

  if (cells.length !== SIZE) throw new Error("棋盘格数不对");
  start();
  return () => {
    cancelAnimationFrame(frame);
    game = null;
  };
}
