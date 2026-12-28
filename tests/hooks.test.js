import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { DIFFICULTIES } from "../src/ai.js";
import {
  buildClearing,
  lengthRate,
  makeLine,
  markWarning,
  openAccount,
  pay,
  shouldAsk,
  poolGap, poolRate, squeezeOf,
} from "../src/bill.js";
import { LINES } from "../src/dialogue.js";
import {
  CALL_AT,
  CALL_SECONDS,
  KEY_AT,
  answerKey,
  callDue,
  callLeft,
  createCall,
  isReturning,
  keyDue,
  quitAction,
  slopeOf,
  takeCall,
  tickCall,
} from "../src/hooks.js";
import { BLINK, LIP, SPRITES, TILT, aimAt, createFace, damp, tiltTransform } from "../src/stage.js";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const game = read("src/game.js");
const html = read("index.html");
const css = read("styles.css");

/** 手动走字的钟：advance(ms) 之后，到点的回调按顺序全部跑完。 */
function clock() {
  let now = 0;
  let id = 0;
  const jobs = new Map();
  return {
    later(fn, ms) {
      id += 1;
      jobs.set(id, { fn, at: now + ms });
      return id;
    },
    cancel: (key) => jobs.delete(key),
    advance(ms) {
      const end = now + ms;
      for (;;) {
        const next = [...jobs].filter(([, job]) => job.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        jobs.delete(next[0]);
        now = next[1].at;
        next[1].fn();
      }
      now = end;
    },
    get now() {
      return now;
    },
  };
}

function faceOn(rng = () => 0.5) {
  const time = clock();
  const seen = [];
  const face = createFace({
    paint: (state) => seen.push({ ...state, at: time.now }),
    later: time.later,
    cancel: time.cancel,
    rng,
  });
  return { time, seen, face };
}

/** 读 JPEG 的宽高，不靠任何依赖。 */
function jpegSize(path) {
  const data = readFileSync(new URL(`../${path}`, import.meta.url));
  for (let i = 2; i < data.length; ) {
    const marker = data[i + 1];
    if (marker >= 0xc0 && marker <= 0xc2) return [data.readUInt16BE(i + 7), data.readUInt16BE(i + 5)];
    i += 2 + data.readUInt16BE(i + 2);
  }
  return null;
}

/* ---------- 立绘 ---------- */

test("六张差分都在，和底图同尺寸，打包清单也带上了", () => {
  const build = read("scripts/build.js");
  for (const kind of ["idle", "tease", "win"]) {
    const { base, blink, talk } = SPRITES[kind];
    assert.deepEqual([blink, talk], [`assets/host-${kind}-blink.jpg`, `assets/host-${kind}-talk.jpg`]);
    for (const path of [base, blink, talk]) {
      assert.ok(existsSync(new URL(`../${path}`, import.meta.url)), path);
      assert.deepEqual(jpegSize(path), [864, 1152], path);
      assert.ok(build.includes(`"${path}"`), `打包漏了 ${path}`);
    }
  }
});

test("眨眼：2.6 到 5.4 秒一次，闭眼 145 毫秒后睁开", () => {
  for (const [roll, wait] of [[0, BLINK.min], [1, BLINK.max]]) {
    const { time, seen, face } = faceOn(() => roll);
    face.start();
    time.advance(wait - 1);
    assert.equal(face.shut, false);
    time.advance(1);
    assert.equal(face.shut, true);
    time.advance(BLINK.close + BLINK.hold - 1);
    assert.equal(face.shut, true);
    time.advance(1);
    assert.equal(face.shut, false);
    assert.equal(seen.filter((s) => s.shut).length, 1);
  }
  assert.deepEqual([BLINK.min, BLINK.max, BLINK.close, BLINK.hold, BLINK.open, BLINK.twice], [2600, 5400, 60, 85, 75, 0.2]);
});

test("补眨：两成概率接着再眨一下，只补一次", () => {
  const count = (roll) => {
    const { time, seen, face } = faceOn(() => roll);
    face.start();
    time.advance(BLINK.min + (BLINK.max - BLINK.min) * roll + 1000);
    return seen.filter((s) => s.shut).length;
  };
  assert.equal(count(0.1), 2);
  assert.equal(count(0.3), 1);
});

test("对口型：120 到 170 毫秒换一次嘴，一停就合上", () => {
  const { time, seen, face } = faceOn();
  face.start();
  face.voice(true);
  assert.equal(face.open, true);
  time.advance(1500);
  const flips = seen.slice(1).map((s) => s.at);
  const gaps = flips.slice(1).map((at, i) => at - flips[i]);
  assert.ok(gaps.length >= 8);
  assert.ok(gaps.every((gap) => gap >= LIP.min && gap <= LIP.max), gaps.join());
  while (!face.open) time.advance(10);
  face.voice(false);
  assert.equal(face.open, false);
  const before = seen.length;
  time.advance(900);
  assert.equal(seen.length, before, "合上之后不该再动嘴");
});

test("眨眼优先：两张差分从不同时压在脸上", () => {
  let n = 0;
  const { time, seen, face } = faceOn(() => ((n += 7) % 10) / 10);
  face.start();
  face.voice(true);
  time.advance(120000);
  assert.ok(seen.filter((s) => s.shut).length > 20);
  assert.ok(seen.some((s) => s.open));
  assert.ok(seen.every((s) => !(s.shut && s.open)));
});

test("换屏停下：眼睁开、嘴合上，之后一动不动", () => {
  const { time, seen, face } = faceOn();
  face.start();
  face.voice(true);
  time.advance(4050);
  face.stop();
  assert.deepEqual([face.shut, face.open, face.voiced], [false, false, false]);
  const before = seen.length;
  time.advance(20000);
  assert.equal(seen.length, before);
});

test("视差：转不过 3.5 度、挪不过 10 像素，靠近目标不冲过头", () => {
  assert.ok(TILT.deg <= 3.5 && TILT.px <= 10);
  assert.deepEqual(aimAt(-500, 5000, 1440, 900), { x: -1, y: 1 });
  assert.match(tiltTransform({ x: 1, y: 1 }), /^perspective\(1100px\) rotateX\(-3\.200deg\) rotateY\(3\.200deg\)/);
  let at = 0;
  for (let i = 0; i < 200; i += 1) {
    const next = damp(at, 1, 16);
    assert.ok(next >= at && next <= 1);
    at = next;
  }
  assert.ok(at > 0.999);
});

test("立绘只叠图不换图，减少动态效果时停掉呼吸", () => {
  const stage = read("src/stage.js");
  assert.equal(stage.match(/\.src = /g).length, 2, "只有预加载和搭台子时给图片地址");
  assert.doesNotMatch(game, /host-(idle|tease|win)/);
  assert.match(css, /prefers-reduced-motion/);
});

/* ---------- 再来的人 ---------- */

test("再来的人：坐下来过一次，标题页就戳穿", () => {
  assert.equal(isReturning(0), false);
  assert.equal(isReturning(null), false);
  assert.equal(isReturning("1"), true);
  assert.deepEqual(LINES.returning, [
    "上次不是发誓不玩了吗？怎么手又自己点回来了？输给我一次，你就再也回不到正常生活了。",
  ]);
  assert.match(game, /isReturning\(store\.visits\) \? LINES\.returning\[0\]/);
  assert.match(game, /jy-visits/);
});

/* ---------- 退出键 ---------- */

test("斩断退路：两个模式都在中盘问，一局只问一次", () => {
  for (const mode of ["gomoku", "othello"]) {
    assert.equal(keyDue({ mode, hostMoves: KEY_AT[mode] - 1, state: "held" }), false);
    assert.equal(keyDue({ mode, hostMoves: KEY_AT[mode], state: "held" }), true);
    for (const state of ["asked", "given", "kept"]) assert.equal(keyDue({ mode, hostMoves: 30, state }), false);
  }
  assert.equal(answerKey("asked", true), "given");
  assert.equal(answerKey("asked", false), "kept");
  assert.equal(answerKey("given", false), "given", "交了就改不了口");
});

test("交出去以后离开键只换来嘲讽，局终自动还回来", () => {
  assert.equal(quitAction({ state: "held", over: false }), "leave");
  assert.equal(quitAction({ state: "kept", over: false }), "leave");
  assert.equal(quitAction({ state: "given", over: false }), "sneer");
  assert.equal(quitAction({ state: "given", over: true }), "leave");
  assert.deepEqual(LINES.keyAsk, ["再往前一步就彻底收不住了。把退出键交给我保管，敢不敢？"]);
  assert.deepEqual(LINES.keyLock, ["连退路都亲手交给我了。从这一步起，你没有反悔的资格。"]);
  assert.deepEqual(LINES.keySneer, ["退路你自己交的，想跑？晚了。"]);
  assert.match(game, /已没收/);
});

test("紧急离席永远能走：不看退出键、不会被禁用，也压不到弹层底下", () => {
  assert.match(html, /<button id="btn-escape" class="escape" type="button">紧急离席<\/button>/);
  const uses = game.match(/btn-escape/g);
  assert.equal(uses.length, 1, "除了绑定，谁都不许动它");
  assert.match(game, /on\("btn-escape", goTitle\)/);
  const goTitle = game.match(/function goTitle\(\) \{[\s\S]*?\n\}/)[0];
  assert.doesNotMatch(goTitle, /exitKey|quitAction|\breturn\b/);
  const level = Number(css.match(/\.escape \{[^}]*z-index: (\d+)/)[1]);
  const others = [...css.matchAll(/([^{}]+)\{[^}]*?z-index: (\d+)/g)].filter(([, name]) => !name.includes(".escape"));
  for (const [, name, z] of others) assert.ok(Number(z) < level, `${name.trim()} 盖住了紧急离席`);
});

/* ---------- 十秒来电 ---------- */

test("来电：两个模式都在中后盘打来，一局一通，十秒走完算没接", () => {
  for (const mode of ["gomoku", "othello"]) {
    assert.equal(callDue({ mode, hostMoves: CALL_AT[mode] - 1, seen: false }), false);
    assert.equal(callDue({ mode, hostMoves: CALL_AT[mode], seen: false }), true);
    assert.equal(callDue({ mode, hostMoves: 40, seen: true }), false);
    assert.ok(CALL_AT[mode] > KEY_AT[mode]);
  }
  assert.equal(CALL_SECONDS, 10);
  const call = createCall(66);
  const shown = [];
  while (call.state === "ringing") {
    shown.push(callLeft(call));
    tickCall(call, 1000);
  }
  assert.deepEqual(shown, [10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
  assert.equal(call.state, "missed");
  assert.equal(call.missed, 132);
  assert.equal(takeCall(call), false, "超时以后再接不算");
});

test("来电：划款单开着就停表，交了就挂断", () => {
  const call = createCall(264);
  tickCall(call, 4000);
  tickCall(call, 60000, true);
  assert.equal(callLeft(call), 6);
  assert.equal(takeCall(call), true);
  assert.equal(tickCall(call, 60000), "taken");
});

test("没接来电：翻倍的单子照样要亲手确认，拉黑警告进清算单", () => {
  assert.equal(makeLine("call", "normal").amount, 66);
  for (const id of ["normal", "hard", "hell", "supreme"]) {
    const { amount, missed } = createCall(makeLine("call", id).amount);
    assert.equal(missed, amount * 2);
  }
  const account = openAccount("normal");
  assert.equal(markWarning(account), 1);
  assert.equal(account.balance, 500, "警告本身不扣钱");
  assert.equal(buildClearing(account, { difficulty: "normal", result: "loss" }).warnings, 1);
  assert.deepEqual(LINES.flashCall, ["敢不接电话？"]);
  assert.match(game, /await demand\(\[charge\("callMiss", \{ amount: call\.missed \}\)\]/);
});

/* ---------- 越陷越深 ---------- */

test("三段话跟着余额换：七成以上、两成到七成、两成以下和透支", () => {
  const at = (balance) => slopeOf({ balance, opening: 1000 });
  assert.deepEqual([1000, 701, 700, 200, 199, 0, -500].map(at), [
    "slopeEarly",
    "slopeEarly",
    "slopeMid",
    "slopeMid",
    "slopeLate",
    "slopeLate",
    "slopeLate",
  ]);
  assert.ok(LINES.slopeEarly.includes("点进来之前还骗自己“只是随便下一盘”吧？"));
  assert.ok(LINES.slopeMid.includes("已经停不下来了吧？继续往下踩，别装模作样了。"));
  assert.ok(LINES.slopeLate.includes("嘴上喊着要完了、生活费没了，手指却点得比谁都快。这就是你要的破灭感吧？"));
});

/* ---------- 至高档一局扣多少 ---------- */

/** 按真实的单价和递单节奏走一局：每隔 every 手中一次事件（五子棋局短，几乎手手有事；黑白棋隔手一次），挂账攒够了就递单。 */
function drain(difficulty, mode, { moves, every, events }) {
  const account = openAccount(difficulty);
  const line = (kind) =>
    makeLine(kind, difficulty, { times: lengthRate(kind, mode) * squeezeOf(difficulty, mode) });
  let pending = [line("entry")];
  let lastAsk = 0;
  for (let hostMoves = 1; hostMoves <= moves; hostMoves += 1) {
    if (hostMoves % every === 0) pending.push(line(events[(hostMoves / every) % events.length]));
    if (pending.length && shouldAsk({ hostMoves, lastAsk, confirms: account.confirms, pending: pending.length, difficulty })) {
      pay(account, pending);
      pending = [];
      lastAsk = hostMoves;
    }
  }
  pay(account, [...pending, line("lossTax")]);
  return account.paid / account.opening;
}

test("至高档：正常打完一局扣掉七成以上，黑白棋打满会透支但不会离谱", () => {
  const gomoku = drain("supreme", "gomoku", { moves: 8, every: 1, events: ["chain", "tap", "ruin", "call", "follow"] });
  const othello = drain("supreme", "othello", { moves: 30, every: 2, events: ["tap", "flip", "call", "follow", "death"] });
  assert.ok(gomoku >= 0.7 && gomoku <= 1.3, `五子棋 ${gomoku}`);
  assert.ok(othello >= 0.7 && othello <= 1.8, `黑白棋 ${othello}`);
});

test("至高档：事件比绝罚档更密，单价只在至高档上调", () => {
  const { hell, supreme } = DIFFICULTIES;
  for (const key of ["popupChance", "curtainChance", "temptChance", "offerChance", "tapChance"]) {
    assert.ok(supreme[key] > hell[key], key);
  }
  assert.ok(supreme.cheatChance >= hell.cheatChance && supreme.stealChance > hell.stealChance);
  for (const id of ["normal", "hard", "hell"]) assert.equal(squeezeOf(id, "gomoku"), 1);
  assert.ok(squeezeOf("supreme", "gomoku") > 1);
  assert.equal(poolGap(3, "supreme", "gomoku"), 3);
  assert.equal(poolGap(3, "supreme", "othello"), 6);
  assert.equal(poolGap(4, "hell", "othello"), 4);
  assert.equal(poolRate("supreme", "gomoku"), 1);
  assert.ok(poolRate("supreme", "othello") < 1);
});
