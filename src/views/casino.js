import { phase2 } from "../phase2-copy.js";
import { BUY_IN, SPINS, createSlot, doubleBet } from "../games/phase2.js";
import { any, button, h, put } from "./dom.js";
import { night, tag, note, heading, gold, quote, seal, box, yen, fill } from "./night.js";

export function mountCasino(body, ctx) {
  const { slot, doubleTable: table } = phase2.casino;
  const { show, art, close } = night(body, ctx, "casino");
  const { sfx, pay, economy } = ctx;
  let locked = false, rolling = false, betting = false;
  const line = quote("");
  const block = () => { sfx.reject(); ctx.say(line, any(slot.escapeBlocks)); };
  function tabs(double) {
    return box("night-tabs", button(slot.name, () => { if (double && !betting) slots();
      else if (betting) ctx.toast("先停手结算，或从顶部紧急离席。"); }, double ? "" : "solid"),
      button(table.name, () => { if (locked) block(); else if (!double) doubling(); }, double ? "solid" : ""));
  }
  function slots() {
    const game = createSlot();
    const wheels = box("wheels");
    const symbols = slot.combos.map(c => c.icons.split(" ")[0]);
    const pool = box("voucher-pool");
    const controls = box("night-panel");
    const counter = tag("");
    function reels(icons) {
      put(wheels, icons.map(i => box("reel", h("span", {}, i))));
    }
    function paint(combo) {
      counter.textContent = fill(slot.lockedCounter, { left: game.left });
      put(pool, tag("待兑奖欠款池"), heading(yen(game.total)),
        game.tickets.map(t => box("voucher", h("span", { title: t.reason }, t.voucherName), yen(t.amount))));
      if (game.left) {
        put(controls, counter, wheels, combo && note(combo.tier + " · " + combo.line), line,
          gold(slot.spinButton, spin), button("离开赌桌", block));
      } else {
        const bill = slot.cashout;
        put(controls, heading(bill.title), wheels, note(combo.line), line, note(fill(bill.sub, { count: SPINS })),
          gold(fill(bill.confirmLabel, { total: yen(game.total) }), () => {
            const total = game.cashout();
            if (!total) return;
            locked = false;
            pay(total, `老虎机清仓 · ${SPINS} 张上贡券`);
            sfx.stamp();
            put(controls, seal("清仓完毕"), heading("-" + yen(total)), quote(any(bill.settledLines)), gold("再上桌", slots));
          }));
      }
    }
    async function spin(e) {
      if (rolling || !game.left) return;
      rolling = e.currentTarget.disabled = true;
      const combo = any(slot.combos);
      const result = combo.icons.split(" ");
      sfx.dice();
      for (const reel of wheels.children) {
        put(reel, ...symbols.map(s => h("span", {}, s)));
        reel.classList.add("spinning");
      }
      for (let i = 0; i < 3; i++) {
        await ctx.wait(i ? 145 : 380);
        if (!ctx.alive()) return;
        const reel = wheels.children[i];
        reel.classList.remove("spinning");
        put(reel, h("span", {}, result[i]));
        sfx.place(true);
      }
      game.spin(combo);
      rolling = false;
      ctx.say(line, any(slot.poolTaunts));
      paint(combo);
    }
    reels(["🪙", "👠", "👑"]);
    put(controls, tag(slot.sub), wheels, quote(fill(slot.buyInLine, { spins: SPINS })), note(slot.lockRule),
      gold(`购币上桌 · ${yen(BUY_IN)}`, () => {
        locked = true;
        pay(BUY_IN, "老虎机 · 购币上桌");
        ctx.say(line, any(slot.poolTaunts));
        paint();
        show(tabs(false), box("casino-floor", controls, box("casino-side", pool)));
      }));
    const right = box("casino-side", art("tease"));
    show(tabs(false), box("casino-floor", controls, right));
  }
  function doubling() {
    let index = 0, spent = 0;
    const panel = box("night-panel");
    const floor = box("night-scene", art("win"), panel);
    function finish(stamp, text) {
      betting = false;
      sfx.stamp();
      put(panel, seal(stamp), heading(`共交出 ${yen(spent)}`), quote(text), gold("再开一桌", doubling));
    }
    function paint() {
      const { tier, amount, fold } = doubleBet(index, economy.balance);
      const fee = index ? table.tiers[index - 1].amount / 2 : fold;
      const foldText = fill(table.fold.buttonStages[Math.floor(index / 4)], { fee: yen(fee) });
      floor.style.setProperty("--heat", (index + 1) / 10);
      put(panel, tag(tier.sub), box("night-clock", yen(tier.amount)),
        box("stakes", table.tiers.map((t, n) => h("i", { class: n <= index ? "on" : "" }))),
        note(index ? `已交出 ${yen(spent)} · 第十档同时清空余款` : table.sub), quote(index ? tier.line : table.introLine),
        index === 0 && note(tier.line),
        gold(tier.btnLabel + (amount > tier.amount ? ` · 含余款共 ${yen(amount)}` : ""), () => {
          betting = true;
          pay(amount, `翻倍桌 · 第 ${tier.step} 档` + (amount > tier.amount ? "及余款" : ""));
          spent += amount;
          sfx.heartbeat(++index / 10);
          if (economy.balance <= 0) finish("余额榨干", any(table.drainedEndings));
          else paint();
        }),
        button(foldText, () => {
          pay(fee, "翻倍桌 · 胆小鬼退场费");
          spent += fee;
          finish(table.fold.shortLabel, any(table.fold.lines));
        }));
    }
    show(tabs(true), floor);
    paint();
  }
  slots();
  return close;
}
