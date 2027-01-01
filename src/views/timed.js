import { any, button, h, put } from "./dom.js";
import { phase2 } from "../phase2-copy.js";
import { POP_CAP, SIGN_FEE, popupBill, resistance, split, rehabTrial } from "../games/phase2.js";
import { night, tag, note, heading, gold, quote, seal, box, yen } from "./night.js";

const thumbnail = () => box("night-preview", h("img", { src: "assets/host-tease.jpg", alt: "" }));

export function mountPopups(body, ctx) {
  const { intro, windows, escalation, surrender, endings } = phase2.popups;
  const { scene, show, art, retry, tick, preview, close } = night(body, ctx, "popups");
  const { sfx, pay } = ctx;
  const clock = box("night-clock"), meter = tag(""), line = quote("");
  const area = box("invasion"), form = box("night-form");
  const secret = button(surrender.hiddenTriggerLabel, sign, "quiet secret");
  let clicks = 0, paid = 0, next = 0, stop, finished = false, start;
  const count = () => area.childElementCount;
  const hud = () => {
    meter.textContent = `${count()} 窗 · 已付 ${yen(paid)} · 到时扣 ${yen(2 * resistance(clicks))}`;
    secret.classList.toggle("lit", clicks > 0);
  };
  function expired() {
    if (!finished && performance.now() - start >= 30000) finish(false);
    return finished;
  }
  function finish(signed) {
    if (finished) return;
    finished = true;
    stop?.();
    const { ending, amount } = popupBill(clicks, signed);
    const end = endings[ending];
    pay(amount, signed ? "签字投降费" : "双倍抗拒费");
    sfx.stamp();
    scene("win", seal(end.stamp), heading(end.title), quote(any(end.lines)),
      note(`认付 ${yen(paid)} ＋ ${signed ? "投降" : "抗拒"} ${yen(amount)} · 共 ${yen(paid + amount)}`), retry());
  }
  function spawn() {
    if (count() >= POP_CAP) return;
    const item = any(windows);
    const card = box("intruder", tag(item.title), h("p", {}, item.body),
      box("night-row", button(item.fakeCloseLabel, () => {
        if (expired()) return;
        const { size, key } = split(count(), ++clicks);
        while (count() < size) spawn();
        if (key) ctx.say(line, any(escalation[key]));
        sfx.reject();
        hud();
      }), gold(item.payLabel, () => {
        if (expired()) return;
        if (card.querySelector("video")) preview(null);
        card.remove();
        pay(item.amount, item.reason);
        paid += item.amount;
        hud();
      })));
    if (count() % 3 === 0) {
      const frame = thumbnail();
      card.prepend(frame);
      preview(frame);
    }
    card.style.setProperty("--x", (0.07 + 0.86 * Math.random()).toFixed(3));
    card.style.setProperty("--y", (0.07 + 0.86 * Math.random()).toFixed(3));
    area.append(card);
    hud();
    if (count() === POP_CAP) ctx.say(line, any(escalation.overflow));
    sfx.popup();
  }
  function sign() {
    if (expired()) return;
    area.hidden = secret.hidden = true;
    form.hidden = false;
    const confirm = gold(`${surrender.confirmLabel} · ${yen(SIGN_FEE)}`, () => {
      if (!expired() && form.querySelector("input:checked")) finish(true);
    });
    confirm.disabled = true;
    put(form, heading(surrender.panelTitle), note(surrender.panelSub),
      box("night-oaths", surrender.oaths.map(text => h("label", {},
        h("input", { type: "radio", name: "oath", onchange: () => confirm.disabled = false }), text))),
      confirm, button("继续硬撑", () => {
        area.hidden = secret.hidden = false;
        form.hidden = true;
      }));
  }
  function begin(text) {
    form.hidden = true;
    show(box("desktop", art("tease"), box("night-row", clock, meter), line, area, form, secret));
    ctx.say(line, text);
    start = performance.now();
    stop = tick(ms => {
      if (ms >= 30000) { finish(false); return false; }
      clock.textContent = ((30000 - ms) / 1000).toFixed(1);
      if (ms >= next) {
        next = ms + 1500 + 700 * Math.random();
        spawn();
      }
    });
  }
  scene("tease", tag(intro.badge), heading(intro.headline), quote(intro.body), note(intro.hint),
    note("抗拒底费 ¥38，每点叉加 ¥18。到时翻倍，签字只收 ¥88。"),
    box("night-row", button(intro.fakeRefuse.label, () => begin(intro.fakeRefuse.backfireLine)),
      gold(intro.accept.label, () => begin(intro.accept.startLine))));
  return close;
}

export function mountRehab(body, ctx) {
  const { intro, baits, relapse, passed } = phase2.rehab;
  const { scene, art, show, retry, tick, preview, close } = night(body, ctx, "rehab");
  const trial = rehabTrial();
  const { progress, sfx } = ctx;
  const stats = () => note(`最长戒断 ${progress.state.best.toFixed(1)} 秒 · 破戒 ${progress.state.failures} 次`);
  let stop;
  function finish(ms, bait) {
    const result = trial.finish(ms, bait);
    if (!result) return;
    stop?.();
    progress.record(result);
    sfx.stamp();
    if (result.passed) {
      scene("idle", seal(passed.stamp), heading("60.0 秒"), stats(), gold(passed.rewardLabel, () => {
        if (trial.claim(ctx.economy)) scene("idle", tag("奖金已入账 · +¥100"), quote(any(passed.lines)), retry());
      }));
    } else {
      ctx.pay(result.penalty, bait.reason + " · 双倍扣");
      scene("win", seal(relapse.stamp), heading(`坚持了 ${result.seconds.toFixed(1)} 秒`),
        tag(`${bait.reason} · -${yen(result.penalty)}`), quote(any(relapse[result.bracket])), stats(), retry());
      body.querySelector(".night-scene").classList.add("relapsed");
    }
  }
  function begin() {
    const clock = box("night-clock"), field = box("bait-field");
    show(box("clinic", art("idle"), tag(intro.badge), clock, quote(intro.startLine), field));
    let last = -1;
    const start = performance.now();
    stop = tick(ms => {
      if (ms >= 60000) { finish(ms); return false; }
      clock.textContent = ((60000 - ms) / 1000).toFixed(1);
      const i = Math.floor(ms * baits.length / 60000);
      if (i === last) return;
      last = i;
      const b = baits[i];
      const lure = gold(b.button, () => finish(performance.now() - start, b));
      const card = box("bait", tag(b.title), note(b.sub),
        ["tease", "whisper"].includes(b.type) && box("wave", "▶  ▂▃▅▃▇▅▂▅▆▂ ▏ 0:04"), lure, h("i"));
      card.dataset.type = b.type;
      const frame = ["tease", "closeup", "heel_snap", "final_flash"].includes(b.type) && thumbnail();
      if (frame) card.prepend(frame);
      preview(frame);
      field.style.alignItems = ["start", "center", "end"][i % 3];
      field.style.justifyItems = ["center", "end", "start"][i % 3];
      put(field, card);
      sfx.popup();
      sfx.heartbeat(ms / 60000);
    });
  }
  scene("idle", tag(intro.badge), heading("60.0 秒"), quote(intro.manifesto), note(intro.rule), stats(), gold(intro.startButton, begin));
  return close;
}
