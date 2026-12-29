import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import {
  PLEDGES,
  REIMBURSE,
  TYPED,
  TYPED_CAP,
  buildClearing,
  canConfirm,
  createDeck,
  makeLine,
  makePledge,
  markDeath,
  matchTyped,
  openAccount,
  openingLines,
  pay,
  refuseMarkup,
  refusePenalty,
  reimburseLine,
  shouldType,
  sumLines,
  typeInto,
  typedPledge,
} from "../src/bill.js";
import { LINES, pick } from "../src/dialogue.js";
import { WHEN, allowed, cutBy, reach, readBoard, run } from "../src/gate.js";
import { BLACK, WHITE } from "../src/othello.js";
import { CUT, FLASHES, SPRITES, createCut } from "../src/stage.js";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const game = read("src/game.js");
const css = read("styles.css");
const page = read("index.html");
const allLines = Object.values(LINES).flat(2).filter((line) => typeof line === "string");

/** 11 路空盘，按 [行, 列] 摆子。 */
function board({ white = [], black = [] } = {}) {
  const cells = Array.from({ length: 11 }, () => Array(11).fill(0));
  for (const [r, c] of white) cells[r][c] = WHITE;
  for (const [r, c] of black) cells[r][c] = BLACK;
  return cells;
}
const row = (r, from, n) => Array.from({ length: n }, (_, i) => [r, from + i]);
const facts = (stones, extra) => readBoard("gomoku", board(stones), extra);

/** 一个池子抽很多次，抽得出来的全部句子。 */
function drawn(kind, seen, times = 400) {
  const out = new Set();
  for (let i = 0; i < times; i += 1) out.add(pick(kind, Math.random, seen));
  return out;
}

/* ---------- 台词认棋盘 ---------- */

const TWO_SHORT = "还差两颗？你永远差两颗。";
const HERS = "我都快连上了，你在看哪儿？";
const STYLE = "你那点路数，写在脸上了。";

test("第一颗白子落下去，喊不出“还差两颗”", () => {
  const one = facts({ white: [[4, 4]], black: [[5, 5]] }, { last: { cell: [5, 5], by: BLACK } });
  assert.equal(one.mine, 1);
  assert.equal(allowed(TWO_SHORT, one), false);
  for (const kind of Object.keys(LINES)) {
    if (Array.isArray(LINES[kind]) && LINES[kind].includes(TWO_SHORT)) {
      assert.ok(!drawn(kind, one).has(TWO_SHORT), kind);
    }
  }
});

test("你真有三颗、还成得了五，她才说“还差两颗”", () => {
  assert.equal(allowed(TWO_SHORT, facts({ white: row(5, 3, 3) })), true);
  assert.equal(allowed(TWO_SHORT, facts({ white: row(5, 3, 2) })), false);
  assert.equal(allowed(TWO_SHORT, facts({ white: row(5, 3, 4) })), false, "四颗是差一颗");
  // 三颗挤在两头都堵死的缝里，永远成不了五
  const dead = facts({ white: row(5, 3, 3), black: [[5, 2], [5, 6]] });
  assert.equal(dead.reach < 3, true);
  assert.equal(allowed(TWO_SHORT, dead), false);
});

test("她自己连到三颗，才说“我都快连上了”", () => {
  assert.equal(allowed(HERS, facts({ black: row(5, 3, 2) })), false);
  assert.equal(allowed(HERS, facts({ black: [[5, 3], [5, 5], [5, 7]] })), false, "散着的不算");
  assert.equal(allowed(HERS, facts({ black: row(5, 3, 3) })), true);
});

test("你一颗没下，她不评你的路数", () => {
  const empty = facts({ black: [[5, 5]] }, { last: { cell: [5, 5], by: BLACK } });
  assert.equal(empty.mine, 0);
  assert.equal(allowed(STYLE, empty), false);
  for (const kind of ["hostMoveGmk", "idle", "greet", "firstYield"]) assert.ok(!drawn(kind, empty).has(STYLE), kind);
  assert.equal(allowed(STYLE, facts({ white: row(5, 3, 3) })), true);
});

test("说到连线、差几颗、翻了几颗的句子都挂了条件，条件不成立就抽不出来", () => {
  const claims = allLines.filter((line) => /还差[一两三四]|差一颗|快连上|连上了|连线|要成了|路数|翻你几颗|这条线断/.test(line));
  assert.ok(claims.length >= 6, `${claims.length}`);
  for (const line of claims) {
    assert.ok(WHEN[line], line);
    assert.equal(allowed(line, null), false, `没给盘面也说了：${line}`);
  }
  for (const line of Object.keys(WHEN)) assert.ok(allLines.includes(line), `门控写了，库里没有：${line}`);
});

test("两种棋、空盘到残局，每个池子都抽得出一句，而且句句过得了门", () => {
  const eight = Array.from({ length: 8 }, () => Array(8).fill(0));
  const scenes = [facts({}), facts({ white: row(5, 3, 3), black: row(7, 3, 4) }), readBoard("othello", eight), null];
  for (const kind of Object.keys(LINES)) {
    if (!Array.isArray(LINES[kind]) || typeof LINES[kind][0] !== "string") continue;
    for (const scene of scenes) {
      if (LINES[kind].every((line) => !allowed(line, scene))) continue;
      for (const line of drawn(kind, scene, 40)) assert.ok(line && allowed(line, scene), `${kind}：${line}`);
    }
  }
});

test("数子的三个函数：能成五的、挨着的、被她断掉的", () => {
  const gap = board({ white: [[5, 2], [5, 3], [5, 5]] });
  assert.equal(reach(gap, WHITE), 3);
  assert.equal(run(gap, WHITE), 2);
  const cut = board({ white: row(5, 3, 3), black: [[5, 6]] });
  assert.equal(cutBy(cut, [5, 6], WHITE), 3);
  assert.equal(cutBy(board({ white: [[1, 1]], black: [[9, 9]] }), [9, 9], WHITE), 0);
});

test("game.js 抽台词一律带着盘面", () => {
  assert.match(game, /readBoard\(game\.mode, game\.board/);
  assert.match(game, /boardFacts\(\)/);
});

/* ---------- 台词口气 ---------- */

test("没有翻译腔，没有局内法务词，也没有酒吧", () => {
  const stiff =
    /从这一步起|反悔的资格|破灭感|彻底收不住|正常生活|交给我保管|斩断退路并|以此为证|亲手葬送|命运|灵魂|臣服|深渊|堕落|契约精神|本人自愿|不可撤销|最终解释权|虚拟|模拟|合规|免责|红酒|鸡尾酒|威士忌|干杯|酒吧|酒托|夜场|吧台|开瓶|香槟|包厢|黑皮诺|酒水/;
  const bits = [...allLines, ...PLEDGES, ...TYPED, ...REIMBURSE.map((item) => item.reason)];
  assert.deepEqual(bits.filter((line) => stiff.test(line)), []);
});

test("退出键那两个按钮都是你自己的口气，底下没有说明书", () => {
  assert.match(page, />亲手把退出键交给她</);
  assert.match(page, />我不敢，留着退路</);
  assert.doesNotMatch(page, /key-note/);
});

/* ---------- 认账 ---------- */

test("誓言十六到二十句，一轮里不重样，洗牌接缝处也不连着两遍", () => {
  assert.ok(PLEDGES.length >= 16 && PLEDGES.length <= 20);
  assert.equal(new Set(PLEDGES).size, PLEDGES.length);
  const draw = createDeck(PLEDGES);
  const rounds = Array.from({ length: PLEDGES.length * 5 }, () => draw());
  assert.equal(new Set(rounds.slice(0, PLEDGES.length)).size, PLEDGES.length);
  for (let i = 1; i < rounds.length; i += 1) assert.notEqual(rounds[i], rounds[i - 1]);
});

test("手打的话四到六个字，一个字都不能差，差了付不出去", () => {
  assert.ok(TYPED.length >= 4);
  for (const text of TYPED) assert.match(text, /^[\u4e00-\u9fff]{4,6}$/);
  const account = openAccount("normal");
  const lines = [makeLine("death", "normal")];
  const press = (pledge) => (canConfirm(pledge) ? pay(account, lines) : 0);
  let pledge = typedPledge("我是提款机");
  for (const value of ["", "我是", "我是提款", "我是提款机器", "我是 提款机", "wo shi ti kuan ji", null]) {
    pledge = typeInto(pledge, value);
    assert.equal(press(pledge), 0, String(value));
  }
  assert.equal(account.confirms, 0);
  pledge = typeInto(pledge, " 我是提款机\u3000");
  assert.equal(matchTyped("我是提款机", "　我是提款机 "), true);
  assert.ok(press(pledge) > 0);
  assert.equal(canConfirm(typeInto(pledge, "我是提款")), false, "改错了又锁回去");
});

test("手打只在抹子、送死、大额报价这些高潮单上，一局最多两次", () => {
  const low = () => 0;
  for (const kind of ["ruin", "death", "allin"]) assert.equal(shouldType({ kinds: [kind], typed: 0, rng: low }), true, kind);
  assert.equal(shouldType({ kinds: ["steal"], bigQuote: true, typed: 0, rng: low }), true);
  assert.equal(shouldType({ kinds: ["entry"], typed: 0, rng: low }), false);
  assert.equal(shouldType({ kinds: ["death"], typed: TYPED_CAP, rng: low }), false);
  assert.equal(TYPED_CAP, 2);
  const pledge = makePledge(openAccount("normal"), [makeLine("death", "normal")], { typed: 0, rng: low });
  assert.equal(pledge.typed, true);
  assert.ok(TYPED.includes(pledge.text));
});

test("输入框接得住中文输入法：选完词再比对", () => {
  for (const id of ["slip-type", "quote-type"]) assert.ok(page.includes(`id="${id}"`), id);
  assert.match(game, /compositionend/);
});

/* ---------- 开局与报销 ---------- */

test("开局一步付清：后手 ¥28，抢先手合并 ¥78", () => {
  assert.equal(sumLines(openingLines(false, "normal")), 28);
  assert.equal(sumLines(openingLines(true, "normal")), 78);
  assert.deepEqual(openingLines(true, "normal").map((line) => line.kind), ["entry", "first"]);
});

test("报销单都是过日子的开销，价钱为正，没有一张跟喝酒有关", () => {
  assert.ok(REIMBURSE.length >= 8);
  for (const item of REIMBURSE) {
    assert.ok(item.reason && item.base > 0);
    assert.doesNotMatch(item.reason, /酒|吧台|包厢|开瓶/);
    assert.ok(reimburseLine(item, "normal").amount > 0);
  }
});

test("拒付没有白嫖：要么没一颗子，要么挂违约金，下一张还要涨三到五成", () => {
  for (const roll of [0, 0.3, 0.64, 0.65, 0.99]) {
    for (const stones of [0, 1, 2, 9]) {
      const penalty = refusePenalty({ stones, rng: () => roll });
      assert.ok(["stone", "fee"].includes(penalty));
      if (stones < 2) assert.equal(penalty, "fee", "盘上没子可抹就罚钱");
    }
    const up = refuseMarkup(() => roll);
    assert.ok(up >= 1.3 && up <= 1.5, `${up}`);
  }
  assert.ok(makeLine("dodge", "normal").amount > 0);
  assert.equal(makeLine("dodge", "normal").reason, "拒付报销违约金");
  const [item] = REIMBURSE;
  assert.ok(reimburseLine(item, "normal", 1.3).amount > reimburseLine(item, "normal").amount);
  const refuse = game.slice(game.indexOf("async function refuseBill"), game.indexOf("function refuseSpot"));
  assert.match(refuse, /popupMarkup = refuseMarkup\(\)/);
  assert.match(refuse, /demand\(\[charge\("dodge"\)\]/);
  assert.match(refuse, /stain\(/);
});

/* ---------- 征收、残留、送死 ---------- */

test("强制征收压住了就真免单，下一次加倍", () => {
  assert.equal(LINES.poolStop[0], "行，这次算你手快。下一次加倍。");
  const at = game.indexOf("game.poolDouble = true");
  assert.ok(at > 0);
  const branch = game.slice(game.lastIndexOf("if (", at), game.indexOf("return", at));
  assert.doesNotMatch(branch, /demand\(|charge\(|deduct\(|hang\(/, "免单的分支里不许再收钱");
});

test("新开一局先擦掉上一局的红字", () => {
  assert.match(game, /ui\.delta\.textContent = ""/);
  assert.match(game, /ui\.delta\.classList\.remove\("show"\)/);
});

test("亲手送死只数三种：送死格、送她一子、押生活费；交退出键不算", () => {
  assert.equal([...game.matchAll(/markDeath\(game\.account\)/g)].length, 3);
  const account = openAccount("normal");
  pay(account, [makeLine("entry", "normal")]);
  assert.equal(buildClearing(account).deaths, 0, "光付钱不算送死");
  markDeath(account);
  assert.equal(buildClearing(account).deaths, 1);
});

/* ---------- 换姿势 ---------- */

test("换姿势全程只有一张脸：先压暗，暗着硬切，再亮起来，一共 80 到 110 毫秒", () => {
  assert.ok(CUT.dark + CUT.rise >= 80 && CUT.dark + CUT.rise <= 110);
  const jobs = [];
  const log = [];
  let dark = false;
  const cut = createCut({
    show: (kind) => log.push([kind, dark]),
    dim: (on) => (dark = on),
    later: (fn, ms) => jobs.push([fn, ms]),
  });
  const next = () => jobs.shift()[0]();
  cut.to("idle");
  assert.deepEqual(log, [["idle", false]]);
  cut.to("win");
  assert.equal(cut.shown, "idle", "压暗的时候还是旧图");
  cut.to("tease");
  next();
  assert.deepEqual(log.at(-1), ["tease", true], "换图那一下是黑的，中途改主意只认最后一个");
  assert.equal(log.length, 2);
  next();
  assert.equal(dark, false);
  assert.equal(jobs.length, 0);
});

test("姿势层没有透明度过渡，只有同姿势的眨眼和说话可以淡", () => {
  const rules = [...css.matchAll(/([^{}]*\.mood[^{}]*)\{([^}]*)\}/g)];
  assert.ok(rules.length > 0);
  for (const [, selector, body] of rules) {
    for (const part of selector.split(",").filter((item) => /\.mood(\.on)?\s*$/.test(item.trim()))) {
      assert.doesNotMatch(body, /transition|animation/, part.trim());
    }
  }
});

test("抓包不再用捂嘴脸红那张，突脸各有各的镜头", () => {
  assert.doesNotMatch(Object.values(SPRITES.caught).join(), /host-caught/);
  assert.doesNotMatch(read("scripts/build.js"), /host-caught/);
  assert.notEqual(FLASHES.refuse, undefined);
  const shots = ["steal", "key", "refuse", "death", "final"].map((name) => FLASHES[name].shot);
  for (const shot of shots) assert.ok(css.includes(`[data-shot="${shot}"]`), shot);
  assert.ok(new Set(shots).size >= 4, shots.join());
});

/* ---------- 布局 ---------- */

test("弹窗里没有第二张她，紧急离席钉在顶上", () => {
  assert.doesNotMatch(page + css, /ask-art/);
  const escape = css.match(/\n\.escape \{([^}]*)\}/)[1];
  assert.match(escape, /position: fixed/);
  assert.match(escape, /top:/);
  assert.doesNotMatch(escape, /bottom:/);
  for (const file of readdirSync(new URL("../src/", import.meta.url))) assert.ok(read("scripts/build.js").includes(`src/${file}`), file);
});

test("窄屏上弹窗跟着屏幕缩，推送条不从离席键上扫过去", () => {
  const phone = css.match(/\n  \.ask \{\n    width: 100%;([^}]*)\}/);
  assert.ok(phone, "手机上 .ask 要占满可用宽度");
  assert.match(phone[1], /min-width: 0/);
  const push = css.match(/@keyframes push-in \{([^]*?)\n\}/)[1];
  assert.doesNotMatch(push, /translate/);
});
