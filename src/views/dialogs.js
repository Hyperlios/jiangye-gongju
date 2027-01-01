import { formatYuan, matchTyped } from "../bill.js";
import { DEBT, DEBT_PHRASES, WORK_PHRASES, JOBS, debtOwed } from "../economy.js";
import { HUB_LINES, RULES, SOURCES } from "../hublines.js";
import { any, button, h, put, row } from "./dom.js";

/** 大厅里所有的弹层共用一张纸。同一时间只开一张，关掉等于回答「不」。 */
export function createSheet(layer, slip) {
  let done = null;
  let opener = null;
  const close = (value = false) => {
    if (!done) return;
    const resolve = done;
    done = null;
    layer.hidden = true;
    slip.replaceChildren();
    opener?.isConnected && opener.focus({ preventScroll: true });
    resolve(value);
  };
  layer.addEventListener("click", (event) => event.target === layer && close());
  document.addEventListener("keydown", (event) => event.key === "Escape" && close());
  return {
    close,
    get busy() {
      return Boolean(done);
    },
    open(title, kids, { kind = "", exit = "关上" } = {}) {
      close();
      opener = document.activeElement;
      slip.className = `slip hub-slip ${kind}`.trim();
      put(slip, 
        h("button", { class: "exit", type: "button", onclick: () => close() }, exit),
        h("small", { id: "hub-slip-title" }, title),
        ...kids.flat().filter(Boolean),
      );
      slip.scrollTop = 0;
      layer.hidden = false;
      slip.focus({ preventScroll: true });
      return new Promise((resolve) => {
        done = resolve;
      });
    },
  };
}

/** 勾选或者手打。返回元素和「现在能不能确认」。 */
export function pledgeField(pledge, onchange) {
  if (!pledge) return { el: null, ok: () => true };
  const input = h("input", pledge.typed
    ? { type: "text", maxlength: 12, autocomplete: "off", autocapitalize: "off", spellcheck: "false", "aria-label": `照着打：${pledge.text}` }
    : { type: "checkbox" });
  const ok = () => (pledge.typed ? matchTyped(pledge.text, input.value) : input.checked);
  const el = pledge.typed
    ? h("label", { class: "typed" }, h("b", {}, pledge.text), input)
    : h("label", { class: "pledge" }, input, h("i"), h("span", {}, pledge.text));
  input.addEventListener("input", () => {
    el.classList.toggle("ok", pledge.typed && ok());
    onchange(ok());
  });
  return { el, ok };
}

export function createDialogs({ sheet, economy, api, sfx, go, toast }) {
  /** 付款单：名目、金额、要不要宣誓，按下确认才算数。 */
  function bill({ title, line, reason, amount, pledge = null, yes = "我付", no = "先不付" }) {
    const confirm = button(`${yes} ${formatYuan(amount)}`, () => sheet.close(true), "confirm");
    const field = pledgeField(pledge, (ok) => {
      confirm.disabled = !ok;
    });
    confirm.disabled = Boolean(pledge);
    return sheet.open(
      title,
      [
        h("p", { class: "slip-line" }, line),
        h("ul", { class: "hub-rows" }, row(reason, amount), row("付完还剩", economy.balance - amount)),
        field.el,
        confirm,
      ],
      { exit: no },
    );
  }

  async function checkin() {
    if (!economy.canCheckin()) {
      return sheet.open("每日签到", [
        h("p", { class: "slip-line" }, HUB_LINES.checkinDone),
        h("p", { class: "slip-after" }, `已经连签 ${economy.state.checkinStreak} 天。`),
        button("知道了", () => sheet.close(), "solid"),
      ]);
    }
    const got = economy.checkin();
    sfx.stamp();
    return sheet.open("每日签到 · 今日低保", [
      h("p", { class: "slip-total" }, h("b", { class: "num" }, `+${formatYuan(got.amount)}`)),
      h("p", { class: "slip-line" }, any(HUB_LINES.checkin.slice(0, got.streak > 3 ? 4 : 3))),
      h("p", { class: "slip-after" }, `连签第 ${got.streak} 天。断一天就从 ¥60 重新算。`),
      button("收下", () => sheet.close(true), "solid"),
    ]);
  }

  async function work() {
    const job = economy.nextJob();
    const pay = () => {
      const amount = economy.finishJob(job.id);
      sfx.stamp();
      sheet.open("工钱结清", [
        h("p", { class: "slip-total" }, h("b", { class: "num" }, `+${formatYuan(amount)}`)),
        h("p", { class: "slip-line" }, any(HUB_LINES.worked)),
        button("再干一份", work, "solid"),
        button("够了", () => sheet.close(), ""),
      ]);
    };
    if (job.id === JOBS[0].id) {
      const first = Math.floor(Math.random() * WORK_PHRASES.length);
      const phrases = [WORK_PHRASES[first], WORK_PHRASES[(first + 1 + Math.floor(Math.random() * (WORK_PHRASES.length - 1))) % WORK_PHRASES.length]];
      let at = 0;
      const target = h("b", {}, phrases[0]);
      const input = h("input", { type: "text", maxlength: 24, autocomplete: "off", autocapitalize: "off", spellcheck: "false", "aria-label": "照着打" });
      const count = h("p", { class: "slip-after" }, `第 1 句，共 ${job.rounds} 句`);
      const submit = button("交这一句", () => {
        if (!matchTyped(phrases[at], input.value)) return;
        sfx.stamp();
        at += 1;
        if (at >= job.rounds) return pay();
        target.textContent = phrases[at];
        count.textContent = `第 ${at + 1} 句，共 ${job.rounds} 句`;
        input.value = "";
        submit.disabled = true;
        label.classList.remove("ok");
        input.focus();
      }, "confirm");
      submit.disabled = true;
      const label = h("label", { class: "typed" }, target, input);
      input.addEventListener("input", () => {
        const ok = matchTyped(phrases[at], input.value);
        label.classList.toggle("ok", ok);
        submit.disabled = !ok;
      });
      input.addEventListener("keydown", (event) => event.key === "Enter" && !event.isComposing && submit.click());
      return sheet.open(`${job.name} · ${formatYuan(job.pay)}`, [h("p", { class: "slip-line" }, HUB_LINES.typeJob), label, count, submit], { exit: "不干了" });
    }
    let left = job.taps;
    const number = h("b", { class: "num" }, String(left));
    const brick = h("button", { class: "brick", type: "button" }, number, h("span", {}, "搬"));
    const bar = h("i");
    bar.style.transform = "scaleX(0)";
    brick.addEventListener("click", () => {
      left -= 1;
      sfx.press();
      number.textContent = String(left);
      bar.style.transform = `scaleX(${1 - left / job.taps})`;
      if (left <= 0) pay();
    });
    return sheet.open(`${job.name} · ${formatYuan(job.pay)}`, [
      h("p", { class: "slip-line" }, HUB_LINES.clickJob),
      brick,
      h("div", { class: "hub-bar" }, bar),
    ], { exit: "不干了" });
  }

  async function debt() {
    const phrase = any(DEBT_PHRASES);
    let principal = DEBT.principals[0];
    const owed = h("p", { class: "slip-after" });
    const confirm = button("", () => {
      const signed = economy.signDebt(principal, phrase, field.el.querySelector("input").value);
      if (!signed) return;
      sfx.slam(true);
      sheet.open("契约生效", [
        h("p", { class: "slip-total" }, h("b", { class: "num" }, `+${formatYuan(signed.principal)}`)),
        h("p", { class: "slip-line" }, any(HUB_LINES.debtDone)),
        h("p", { class: "slip-after" }, `现在一共欠 ${formatYuan(signed.debt)}，去账本里还。`),
        button("我认", () => sheet.close(true), "solid"),
      ], { kind: "contract" });
    }, "confirm");
    confirm.disabled = true;
    const field = pledgeField({ text: phrase, typed: true }, (ok) => {
      confirm.disabled = !ok;
    });
    const picks = DEBT.principals.map((amount) =>
      h("button", { class: "pick", type: "button", onclick: () => choose(amount) }, formatYuan(amount)));
    function choose(amount) {
      principal = amount;
      picks.forEach((el, i) => {
        const on = DEBT.principals[i] === amount;
        el.classList.toggle("on", on);
        el.setAttribute("aria-pressed", String(on));
      });
      owed.textContent = `到手 ${formatYuan(amount)}，要还 ${formatYuan(debtOwed(amount))}。`;
      confirm.textContent = `签字借 ${formatYuan(amount)}`;
    }
    choose(principal);
    return sheet.open("欠债契约", [
      h("p", { class: "slip-line" }, HUB_LINES.debtAsk),
      h("div", { class: "picks" }, picks),
      owed,
      field.el,
      confirm,
    ], { kind: "contract", exit: "不借" });
  }

  function ledger(line = HUB_LINES.ledger) {
    const { state } = economy;
    const payBack = (amount) => {
      const before = economy.state.debt;
      if (!economy.repay(amount)) return;
      sfx.stamp();
      ledger(before <= amount ? HUB_LINES.clear : any(HUB_LINES.repay));
    };
    const able = Math.max(0, Math.min(state.balance, state.debt));
    const sums = [...new Set([Math.min(100, able), able])].filter(Boolean);
    return sheet.open("账本流水", [
      h("p", { class: "slip-line" }, line),
      h("ul", { class: "hub-rows" },
        row("当前余额", state.balance),
        row("未还欠债", state.debt),
        row("今日交出", state.todayTribute),
        row("累计已交出", state.totalTribute)),
      state.debt > 0 && h("div", { class: "repay" },
        sums.length
          ? sums.map((amount) => button(amount === state.debt ? `全部还清 ${formatYuan(amount)}` : `还 ${formatYuan(amount)}`, () => payBack(amount), "solid"))
          : h("p", { class: "slip-after" }, "钱包里没钱可还，先去挣。")),
      h("ol", { class: "flow" }, state.ledger.length
        ? state.ledger.map((entry) =>
          h("li", { class: entry.type },
            h("time", {}, new Date(entry.at).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false })),
            h("span", {}, `${SOURCES[entry.source] ? `${SOURCES[entry.source]} · ` : ""}${entry.reason}`, entry.credit ? h("em", {}, `其中 ${formatYuan(entry.credit)} 走单局额度`) : null),
            h("b", { class: "num" }, `${entry.amount > 0 ? "+" : ""}${formatYuan(entry.amount)}`)))
        : h("li", { class: "none" }, "还没有一笔。这页不该这么干净。")),
    ], { kind: "tall" });
  }

  async function board() {
    const list = h("ol", { class: "flow ranks" });
    const note = h("p", { class: "slip-after" }, "正在翻账。");
    const { rounds, wins } = economy.state;
    const shown = sheet.open("战绩和榜单", [
      h("ul", { class: "hub-rows" }, row("下过的棋", `${rounds} 局`), row("赢过她", `${wins} 局`), row("累计已交出", economy.state.totalTribute)),
      list,
      note,
    ], { kind: "tall" });
    const { source, rows } = await api.leaderboard();
    put(list, ...rows.map((item, i) =>
      h("li", { class: item.me ? "me" : "" }, h("time", {}, String(item.place ?? i + 1)), h("span", {}, item.name), h("b", { class: "num" }, formatYuan(item.total)))));
    note.textContent = source === "remote" ? "全站榜单，按累计交出排。" : "本机榜单。除了你这一行，其他都是编出来陪你排队的。";
    return shown;
  }

  const rules = () => sheet.open("大厅规矩", [
    h("ol", { class: "hub-rules" }, RULES.map(([title, text]) => h("li", {}, h("b", {}, title), text))),
    button("知道了", () => sheet.close(), "solid"),
  ], { kind: "tall" });

  /** 没钱了。给三条弄钱的路；棋局还可以按单局额度接着玩，返回 true 就是接着玩。 */
  function guide({ line = HUB_LINES.poor, session = false } = {}) {
    sfx.reject();
    return sheet.open("余额不够", [
      h("p", { class: "slip-line" }, line),
      h("p", { class: "slip-after" }, `钱包里现在是 ${formatYuan(economy.balance)}。`),
      h("div", { class: "ways" },
        economy.canCheckin() && button("去签到", checkin, "solid"),
        button("去打工", work, "solid"),
        button("签欠债契约", debt, "solid"),
        session && button("不管了，按单局额度玩", () => sheet.close(true), "")),
    ], { exit: "算了" });
  }

  const note = (title, kids, options) => sheet.open(title, kids, options);
  const close = (value) => sheet.close(value);

  const busy = () => sheet.busy;

  return { note, close, busy, bill, checkin, work, debt, ledger, board, rules, guide, go };
}
