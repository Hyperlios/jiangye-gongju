import { phase2 } from "../phase2-copy.js";
import { consult, diagnose } from "../games/phase2.js";
import { button, h } from "./dom.js";
import { night, box, tag, quote, note, heading, fill, gold, seal, yen } from "./night.js";

const { intro, doors, reportUi: ui } = phase2.abyss;

function saveReport(subject, report, d) {
  const canvas = h("canvas", { width: 1200, height: 1720 });
  const c = canvas.getContext("2d");
  c.fillStyle = "#13070a";
  c.fillRect(0, 0, 1200, 1720);
  c.strokeStyle = "#c49453";
  c.lineWidth = 3;
  for (const n of [38, 50]) c.strokeRect(n, n, 1200 - n * 2, 1720 - n * 2);
  const gold = "#e8b766";
  function write(text, y, size = 36, color = "#fae9d2", x = 112, width = 976) {
    c.fillStyle = color;
    c.font = `600 ${size}px "Songti SC",serif`;
    c.fillText(text, x, y, width);
  }
  function rule(y) { c.fillStyle = "#9c7146"; c.fillRect(112, y, 976, 2); }
  write(ui.headerTitle, 154, 48, gold);
  write(`${ui.subjectLabel}  ${subject}     /     ${report.date}`, 235);
  rule(288);
  write(d.name, 405, 64);
  write(`${ui.sanLabel}  ${report.san}    ·    ${ui.paidLabel}  ${yen(report.spent)}`, 496, 34, gold);
  write(d.conclusion, 587);
  rule(654);
  write("临床症状", 744, 42, gold);
  d.symptoms.forEach((s, i) => write(`0${i + 1}　${s}`, 825 + i * 78));
  write("主治医嘱", 1114, 42, gold);
  write(d.doctorNote, 1198);
  write("处方", 1325, 42, gold);
  write(d.prescription, 1410);
  rule(1468);
  write(ui.doctorLabel, 1576, 36, gold);
  c.translate(920, 1557);
  c.rotate(-0.13);
  c.strokeStyle = "#ed3856";
  c.lineWidth = 7;
  c.strokeRect(-156, -56, 312, 112);
  write(d.stamp, 22, 58, "#ed3856", -128, 256);
  h("a", { download: `绛夜病历-${subject}-${report.date}.png`, href: canvas.toDataURL("image/png") }).click();
}

export function mountAbyss(body, ctx) {
  const { scene, show, art, close } = night(body, ctx, "abyss");
  const { progress, sfx, economy } = ctx;
  const { subject, report } = progress.state;
  let state = { step: 0, san: 100, spent: 0 };
  function result(record) {
    const d = diagnose(record.san, record.spent);
    show(box("case-sheet", box("night-row", tag(ui.headerTitle), seal(d.stamp)),
      note(`${ui.subjectLabel} ${subject}　/　${record.date}`), heading(d.name),
      tag(`${ui.sanLabel} ${record.san}　·　${ui.paidLabel} ${yen(record.spent)}`),
      note(d.conclusion), tag("临床症状"), h("ol", {}, d.symptoms.map(s => h("li", {}, s))),
      quote(d.doctorNote), note("处方　" + d.prescription), tag(ui.doctorLabel),
      box("night-row", gold(ui.saveBtn, () => saveReport(subject, record, d)), button(ui.retryBtn, () => ctx.go("abyss")))));
  }
  function door() {
    const current = doors[state.step];
    const line = quote(state.step ? "" : intro.startLine);
    const bar = h("progress", { max: 100, value: state.san });
    const stat = tag("");
    function paint() {
      stat.textContent = `${subject}　SAN ${state.san}　·　${current.step} / 10　·　${yen(state.spent)}`;
      bar.value = state.san;
    }
    const choices = current.options.map((option, i) => {
      const btn = button(option.label, async () => {
        choices.forEach(b => b.disabled = true);
        btn.classList.add("chosen");
        state = consult(state, i);
        ctx.pay(option.fee, option.reason);
        paint();
        ctx.say(line, option.reply + (state.bonus ? "　全抵抗回稳 +12" : ""));
        sfx.heartbeat(1 - state.san / 100);
        if (state.done) progress.archive({ san: state.san, spent: state.spent, date: economy.state.day });
        await ctx.wait(1150);
        if (!ctx.alive()) return;
        if (!state.done) return door();
        sfx.stamp();
        result(progress.state.report);
      });
      btn.append(h("small", {}, `${["抵抗", "动摇", "缴械"][i]} · SAN ${option.sanDelta}　${yen(option.fee)}`));
      return btn;
    });
    paint();
    show(box("night-scene doors", art(state.step > 5 ? "win" : "tease"), box("night-panel", stat, bar,
      tag(current.doorTitle + " · 门票 " + yen(current.entryFee) + " 起"), heading(current.question), ...choices, line)));
  }
  scene("tease", tag(intro.clinicName), heading(intro.headline), quote(fill(intro.sub, { subjectId: subject })),
    note("按钮金额已含门票。十门全选抵抗，结案时理智回稳 12 点。"),
    gold(intro.startButton, door), report && button("查看最近病历", () => result(report)));
  return close;
}
