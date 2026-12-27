import {
  BLACK,
  WHITE,
  EMPTY,
  SIZE,
  applyMove,
  cloneBoard,
  countStones,
  createBoard,
  hasMove,
  isGameOver,
  keyOf,
  legalMoves,
} from "./othello.js";
import {
  DIFFICULTIES,
  chooseHelpfulMove,
  chooseMove,
  chooseTemptCell,
  evaluate,
  seizeMany,
  settleTribute,
  stealStone,
} from "./ai.js";
import { createAudio } from "./audio.js";
import {
  BIG_FLIP,
  STAKES,
  buildReceipt,
  formatYuan,
  makeCharge,
  nightKey,
  rankFor,
} from "./bill.js";
import { HOWTO, fill, pick } from "./dialogue.js";
import { billRow, createTypewriter, floatCharge, replay, rollTo } from "./stage.js";

const PORTRAIT = {
  idle: "assets/host-idle.jpg",
  tease: "assets/host-tease.jpg",
  caught: "assets/host-caught.jpg",
  win: "assets/host-win.jpg",
};

const MOOD = { idle: "看着你", tease: "朝你伸手", caught: "被你抓住", win: "很满意" };

const HINT = {
  first: "她先请",
  thinking: "她在挑地方",
  yours: "到你了",
  odd: "有颗子不对劲",
  passHost: "她歇一手",
  passYou: "你没处落子",
  skipped: "这一手归她了",
};

const SPECIAL_MS = 4200;
const CRIMSON_MS = 4200;

const $ = (id) => document.getElementById(id);

const ui = {
  gate: $("gate"),
  leave: $("leave"),
  title: $("title"),
  play: $("play"),
  result: $("result"),
  howto: $("howto"),
  hostZone: $("host-zone"),
  portrait: $("portrait"),
  speech: $("speech"),
  tabTotal: $("tab-total"),
  tabList: $("tab-list"),
  tabEmpty: $("tab-empty"),
  charges: $("charges"),
  frame: $("board-frame"),
  board: $("board"),
  wineWash: $("wine-wash"),
  youCount: $("you-count"),
  hostCount: $("host-count"),
  turnHint: $("turn-hint"),
  diffLabel: $("diff-label"),
  stakeLabel: $("stake-label"),
  legalToggle: $("legal-toggle"),
  soundBtn: $("btn-sound"),
  soundPlayBtn: $("btn-sound-play"),
  objectBtn: $("btn-object"),
  rejectBtn: $("btn-reject"),
  skipBtn: $("btn-skip"),
  restartBtn: $("btn-restart"),
  curtainBtn: $("btn-curtain"),
  popup: $("popup"),
  timer: $("timer"),
  timerFill: $("timer-fill"),
  tap: $("tap"),
  crimson: $("crimson"),
  redirect: $("redirect"),
  special: $("special"),
  offer: $("offer"),
};

const store = {
  get tribute() {
    return Number(localStorage.getItem("jy-tribute") || 0);
  },
  set tribute(value) {
    localStorage.setItem("jy-tribute", String(value));
  },
  get night() {
    try {
      const saved = JSON.parse(localStorage.getItem("jy-night") || "null");
      return saved && saved.key === nightKey() ? Number(saved.total) || 0 : 0;
    } catch {
      return 0;
    }
  },
  set night(total) {
    localStorage.setItem("jy-night", JSON.stringify({ key: nightKey(), total }));
  },
  get round() {
    return Number(localStorage.getItem("jy-round") || 1);
  },
  set round(value) {
    localStorage.setItem("jy-round", String(value));
  },
  get sound() {
    return localStorage.getItem("jy-sound") !== "0";
  },
  set sound(on) {
    localStorage.setItem("jy-sound", on ? "1" : "0");
  },
};

const sfx = createAudio(() => store.sound);
const typewriter = createTypewriter($("line"), $("line-live"));

let game = null;
let tick = 0;
let aiWorker = null;
let aiSeq = 0;
let lineHoldUntil = 0;

/* ---------- 画面与台词 ---------- */

function show(screen) {
  for (const el of [ui.gate, ui.leave, ui.title, ui.play, ui.result]) {
    el.hidden = el !== screen;
  }
  window.scrollTo(0, 0);
}

function lineVars() {
  if (!game) return {};
  const { black, white } = countStones(game.board);
  return {
    white,
    black,
    yields: game.yields,
    tribute: store.tribute,
    diff: game.diff.name,
  };
}

/** 两张脸叠着换：新的淡入并轻轻推近，被抓时整块画面震一下。 */
function setPortrait(kind) {
  const src = PORTRAIT[kind] || PORTRAIT.idle;
  const faces = [...ui.portrait.querySelectorAll(".face")];
  const front = faces.find((face) => face.classList.contains("on")) || faces[0];
  if (front.getAttribute("src") !== src) {
    const back = faces.find((face) => face !== front);
    back.src = src;
    back.classList.add("on");
    front.classList.remove("on");
    replay(ui.portrait, "push");
  }
  ui.portrait.dataset.mood = kind;
  ui.portrait.setAttribute("aria-label", `绛夜，${MOOD[kind] || MOOD.idle}`);
  if (kind === "caught") replay(ui.hostZone, "shake");
  if (game) game.portrait = kind;
}

function say(text) {
  const line = fill(text, lineVars());
  typewriter.say(line);
  replay(ui.speech, "fresh");
  // 重要的话要留够阅读时间，闲聊不能抢。
  lineHoldUntil = Date.now() + 900 + line.length * 85;
  if (game) game.line = line;
}

function sayKind(kind) {
  say(pick(kind));
}

/** 可有可无的闲聊：上一句还没读完就不说。 */
function chatter(kind) {
  if (Date.now() < lineHoldUntil) return;
  sayKind(kind);
}

/* ---------- 账单 ---------- */

/** 她替你勾了一项：立刻入账、跳数、飘字、写进单子。 */
function charge(kind) {
  // 小票开出去之后不再补单。
  if (!game || game.over) return;
  const token = tick;
  const entry = makeCharge(kind, { diffId: game.diff.id });
  const before = rankFor(store.tribute);
  game.entries.push(entry);
  store.tribute += entry.amount;
  store.night += entry.amount;
  setTimeout(() => {
    if (token !== tick) return;
    sfx.cash(entry.amount);
    floatCharge(ui.charges, entry);
    rollTo(ui.tabTotal, store.night);
    ui.tabEmpty.hidden = true;
    ui.tabList.prepend(billRow({ label: entry.item, note: entry.reason, amount: entry.amount }));
    const after = rankFor(store.tribute);
    if (after.index > before.index) {
      floatRank(after.rank.name);
    }
  }, 180);
  renderTop();
}

function floatRank(name) {
  const note = document.createElement("div");
  note.className = "charge rankup";
  const small = document.createElement("span");
  small.textContent = "她换了个叫法";
  const strong = document.createElement("b");
  strong.textContent = name;
  note.append(small, strong);
  ui.charges.append(note);
  setTimeout(() => note.remove(), 3400);
}

/* ---------- 流程工具 ---------- */

function stale(token) {
  return token !== tick || !game;
}

function resolveIf(key, value) {
  if (!game || !game[key]) return;
  const done = game[key];
  game[key] = null;
  done(value);
}

/** 等玩家反应；超时用 fallback 结束。只会结束自己这一次事件。 */
function waitForPlayer(key, ms, fallback) {
  const token = tick;
  return new Promise((resolve) => {
    game[key] = resolve;
    if (!ms) return;
    sleep(ms).then(() => {
      if (token !== tick || !game || game[key] !== resolve) return;
      resolveIf(key, fallback);
    });
  });
}

function hideEvents() {
  for (const el of [
    ui.special,
    ui.popup,
    ui.tap,
    ui.crimson,
    ui.redirect,
    ui.offer,
    ui.wineWash,
    ui.timer,
    ui.curtainBtn,
  ]) {
    el.hidden = true;
  }
}

function cancelPending() {
  stopWorker();
  hideEvents();
  sfx.crimsonOff();
  ui.charges.replaceChildren();
  resolveIf("_cheatResolve");
  resolveIf("_offerResolve", false);
  resolveIf("_specialResolve", false);
  resolveIf("_tapResolve", false);
  resolveIf("_crimsonResolve", false);
  resolveIf("_redirectResolve", false);
}

function wait(ms, allowSkip = true) {
  const token = tick;
  return new Promise((resolve) => {
    const start = Date.now();
    const step = () => {
      if (token !== tick || (allowSkip && game && game.skipWait)) {
        if (allowSkip && game) game.skipWait = false;
        resolve();
        return;
      }
      if (Date.now() - start >= ms) resolve();
      else setTimeout(step, 40);
    };
    step();
  });
}

function sleep(ms) {
  return wait(ms, false);
}

function freshGame(diffId) {
  const diff = DIFFICULTIES[diffId] || DIFFICULTIES.normal;
  return {
    diff,
    board: createBoard(),
    turn: BLACK,
    hostMoves: 0,
    playerMoves: 0,
    yields: 0,
    entries: [],
    followStreak: 0,
    proxyAccepted: false,
    skipNextPlayer: false,
    showLegal: !diff.hideLegal,
    marked: null,
    stolen: null,
    crimsonSeen: false,
    crimsonOn: false,
    cheat: null,
    popup: false,
    popupKind: "warn",
    curtain: null,
    special: false,
    offer: false,
    tap: false,
    redirect: null,
    lastGoodMoveHost: -99,
    busy: true,
    over: false,
    skipWait: false,
    portrait: "idle",
    line: "",
    lastMove: null,
    lastFlips: [],
  };
}

function blocking() {
  return Boolean(
    game &&
      (game.popup ||
        game.special ||
        game.offer ||
        game.tap ||
        game.crimsonOn ||
        game.redirect ||
        game.cheat),
  );
}

/* ---------- 渲染 ---------- */

function setAll(selector, text) {
  document.querySelectorAll(selector).forEach((el) => {
    el.textContent = text;
  });
}

function renderTop() {
  const total = store.tribute;
  const { rank, next, progress, missing } = rankFor(total);
  setAll(".total-num", formatYuan(total));
  setAll(".night-num", formatYuan(store.night));
  setAll(".rank-name", rank.name);
  setAll(
    ".rank-next",
    next ? `再花 ${formatYuan(missing)}，她会改口叫你「${next.name}」。` : "没有更高的称呼了。她懒得想，你继续付。",
  );
  document.querySelectorAll(".rank-fill").forEach((el) => {
    el.style.width = `${Math.round(progress * 100)}%`;
  });
  const sound = `声音 ${store.sound ? "开" : "关"}`;
  ui.soundBtn.textContent = sound;
  ui.soundPlayBtn.textContent = sound;
  if (!game) return;
  const { black, white } = countStones(game.board);
  ui.youCount.textContent = String(white);
  ui.hostCount.textContent = String(black);
  ui.diffLabel.textContent = game.diff.name;
  ui.stakeLabel.textContent = `底注 ×${STAKES[game.diff.id]}`;
  ui.legalToggle.textContent = `提示 ${game.showLegal ? "开" : "关"}`;
}

function cellEl(r, c) {
  return ui.board.children[r * SIZE + c];
}

function buildBoard() {
  ui.board.replaceChildren();
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "cell";
      cell.dataset.r = String(r);
      cell.dataset.c = String(c);
      cell.innerHTML =
        '<span class="stone empty"><i class="side dark"></i><i class="side light"></i></span><span class="hint" hidden></span><span class="mark" hidden>这儿</span>';
      cell.addEventListener("click", () => onCell(r, c));
      ui.board.append(cell);
    }
  }
}

function renderBoard() {
  if (!game) return;
  const locked = game.busy || game.turn !== WHITE || game.over || blocking();
  const legal = new Set(
    game.turn === WHITE && !game.busy ? legalMoves(game.board, WHITE).map((m) => keyOf(m.r, m.c)) : [],
  );
  const flips = game.lastFlips;
  game.lastFlips = [];
  const placed = flips.length ? game.lastMove : null;

  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const cell = cellEl(r, c);
      const value = game.board[r][c];
      const curtained = game.curtain && c >= game.curtain.from && c <= game.curtain.to;
      const here = keyOf(r, c);
      const canPlay = legal.has(here) && value === EMPTY;
      const marked = game.marked && game.marked.r === r && game.marked.c === c;
      const stone = cell.firstElementChild;
      const kind = value === BLACK ? "black" : value === WHITE ? "white" : "empty";

      cell.disabled = Boolean(locked || curtained);
      cell.classList.toggle("curtained", Boolean(curtained));
      cell.classList.toggle("legal", canPlay && !locked);
      cell.classList.toggle("last", Boolean(game.lastMove && game.lastMove.r === r && game.lastMove.c === c));
      stone.classList.remove("black", "white", "empty");
      stone.classList.add(kind);
      stone.classList.toggle("stained", Boolean(game.stolen && game.stolen.r === r && game.stolen.c === c));

      const flipAt = flips.findIndex(([fr, fc]) => fr === r && fc === c);
      if (flipAt >= 0) {
        stone.style.setProperty("--d", `${flipAt * 45}ms`);
        replay(stone, "flip");
      } else if (placed && placed.r === r && placed.c === c) {
        replay(stone, "drop");
      }

      cell.children[1].hidden = !(game.showLegal && canPlay && !marked);
      cell.children[2].hidden = !marked;
      const what = value === BLACK ? "黑子" : value === WHITE ? "白子" : canPlay ? "可以落子" : "空";
      cell.setAttribute("aria-label", `第${r + 1}行第${c + 1}列，${what}`);
    }
  }

  ui.objectBtn.disabled =
    !game.cheat ||
    game.popup ||
    game.special ||
    game.tap ||
    game.crimsonOn ||
    Boolean(game.redirect) ||
    game.over;
  ui.objectBtn.classList.toggle("hot", Boolean(game.cheat && !game.popup));
  ui.rejectBtn.disabled = !(game.offer || game.special || game.marked || game.redirect || game.crimsonOn);
  ui.special.hidden = !game.special;
  ui.popup.hidden = !game.popup;
  ui.timer.hidden = !game.cheat;
  ui.tap.hidden = !game.tap;
  ui.crimson.hidden = !game.crimsonOn;
  ui.wineWash.hidden = !game.crimsonOn;
  ui.redirect.hidden = !game.redirect;
  ui.offer.hidden = !game.offer;
  ui.curtainBtn.hidden = !game.curtain;
  ui.curtainBtn.classList.toggle("right", Boolean(game.curtain && game.curtain.from > 0));
  ui.board.classList.toggle("crimson-on", game.crimsonOn);
  renderTop();
}

/** 把一步棋落到盘上，声音和动画跟着走。 */
function playStone(move, color) {
  const played = applyMove(game.board, move.r, move.c, color);
  if (!played) return null;
  game.board = played.board;
  game.lastFlips = played.flips;
  game.lastMove = { r: move.r, c: move.c };
  sfx.place(color === BLACK);
  sfx.flips(played.flips.length, color === BLACK);
  return played;
}

function runTimedFill(fillEl, total, stillOn) {
  const token = tick;
  const start = Date.now();
  const loop = () => {
    if (token !== tick || !game || !stillOn()) return;
    const left = Math.max(0, total - (Date.now() - start));
    fillEl.style.width = `${(left / total) * 100}%`;
    if (left <= 0) return;
    requestAnimationFrame(loop);
  };
  fillEl.style.width = "100%";
  requestAnimationFrame(loop);
}

/* ---------- 偷子 ---------- */

function startCheatTimer() {
  const total = game.diff.objectMs;
  const token = tick;
  const cheat = game.cheat;
  let spent = 0;
  let last = Date.now();
  const loop = () => {
    if (token !== tick || !game || game.cheat !== cheat) return;
    const now = Date.now();
    if (!game.popup) spent += now - last;
    last = now;
    const left = Math.max(0, total - spent);
    ui.timerFill.style.width = `${(left / total) * 100}%`;
    if (left <= 0) {
      resolveCheat(false);
      resolveIf("_cheatResolve");
      return;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

/** 收尾后仍保持 busy，由 hostTurn 接着走到玩家回合，避免两条流程同时跑。 */
function resolveCheat(objected) {
  if (!game || !game.cheat) return;
  const { r, c, fake } = game.cheat;
  game.cheat = null;
  game.stolen = null;
  game.busy = true;
  if (objected && fake) {
    game.skipNextPlayer = true;
    setPortrait("tease");
    sayKind("fakeCatch");
    sfx.miss();
    charge("fake");
  } else if (objected) {
    game.board[r][c] = WHITE;
    game.lastFlips = [[r, c]];
    game.lastMove = null;
    setPortrait("caught");
    sayKind("caught");
    sfx.snap();
  } else if (!fake) {
    setPortrait("win");
    sayKind("cheatSuccess");
    charge("steal");
  }
  renderBoard();
}

async function maybeCheat() {
  if (!game) return false;
  const whites = [];
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      if (game.board[r][c] === WHITE) whites.push({ r, c });
    }
  }
  // 桌上不到三颗就先不偷：开局一手把人清台，那不叫拉扯。
  if (whites.length < 3) return false;

  let trigger = false;
  if (game.diff.stealChance > 0) {
    trigger = Math.random() < game.diff.stealChance;
  } else if (game.hostMoves > 0 && game.hostMoves % game.diff.cheatEvery === 0) {
    trigger = Math.random() < game.diff.cheatChance;
  }
  if (!trigger) return false;
  const cell = stealStone(game.board, WHITE) || whites[0];
  const fake = Math.random() < game.diff.fakeShake;
  await openCheatWindow(cell, fake);
  return true;
}

async function openCheatWindow(cell, fake) {
  if (!fake) game.board[cell.r][cell.c] = BLACK;
  game.stolen = { r: cell.r, c: cell.c };
  game.cheat = { r: cell.r, c: cell.c, fake };
  game.turn = WHITE;
  game.busy = false;
  setPortrait("tease");
  sayKind("cheatStart");
  sfx.stamp();
  ui.turnHint.textContent = HINT.odd;
  ui.timerFill.style.width = "100%";
  renderBoard();
  const token = tick;
  await maybePopup();
  if (stale(token) || !game.cheat) return;
  const done = new Promise((resolve) => {
    game._cheatResolve = resolve;
  });
  startCheatTimer();
  await done;
}

/* ---------- 干扰 ---------- */

function paintPopup(kind) {
  const prize = kind === "prize";
  game.popupKind = kind;
  ui.popup.dataset.kind = kind;
  $("popup-kicker").textContent = prize ? "会所赠礼" : "前台来电";
  $("popup-title").textContent = prize ? "恭喜这位贵宾" : "打扰一下";
  $("popup-text").textContent = pick(prize ? "popupPrize" : "popupWarn");
}

async function maybePopup(force = false) {
  if (!game || game.popup) return false;
  if (!force && Math.random() > game.diff.popupChance) return false;
  game.popup = true;
  paintPopup(Math.random() < 0.5 ? "prize" : "warn");
  chatter("popup");
  sfx.popup();
  renderBoard();
  return true;
}

function maybeCurtain() {
  if (!game || game.diff.curtainChance <= 0) return;
  if (Math.random() > game.diff.curtainChance) return;
  const curtain = Math.random() < 0.5 ? { from: 0, to: 3 } : { from: 4, to: 7 };
  game.curtain = curtain;
  sayKind("curtain");
  sfx.curtain();
  renderBoard();
  const token = tick;
  sleep(2600).then(() => {
    if (token !== tick || !game || game.curtain !== curtain) return;
    game.curtain = null;
    renderBoard();
  });
}

function stopWorker() {
  if (!aiWorker) return;
  aiWorker.terminate();
  aiWorker = null;
}

function thinkMove(board, color, options) {
  if (typeof Worker === "undefined") {
    return Promise.resolve(chooseMove(board, color, options));
  }
  try {
    aiWorker ||= new Worker(new URL("./ai-worker.js", import.meta.url), { type: "module" });
  } catch {
    return Promise.resolve(chooseMove(board, color, options));
  }
  const id = ++aiSeq;
  return new Promise((resolve) => {
    const worker = aiWorker;
    let settled = false;
    const finish = (move) => {
      if (settled) return;
      settled = true;
      worker.removeEventListener("message", onMessage);
      worker.removeEventListener("error", onError);
      resolve(move);
    };
    const onMessage = (event) => {
      if (!event.data || event.data.id !== id) return;
      finish(event.data.move);
    };
    const onError = () => {
      stopWorker();
      finish(chooseMove(board, color, options));
    };
    worker.addEventListener("message", onMessage);
    worker.addEventListener("error", onError);
    worker.postMessage({ id, board, color, options });
  });
}

function isGoodMove(board, r, c) {
  if ((r === 0 || r === 7) && (c === 0 || c === 7)) return true;
  const moves = legalMoves(board, WHITE);
  if (!moves.length) return false;
  const scored = moves
    .map((move) => {
      const next = applyMove(board, move.r, move.c, WHITE);
      return { move, score: next ? evaluate(next.board, WHITE) : -Infinity };
    })
    .sort((a, b) => b.score - a.score);
  const mine = scored.find((item) => item.move.r === r && item.move.c === c);
  if (!mine) return false;
  const cut = scored[Math.min(scored.length - 1, Math.max(0, Math.ceil(scored.length / 3) - 1))];
  return mine.score >= cut.score;
}

/* ---------- 限时事件 ---------- */

/** 她一次抹掉一片白子。 */
function seize(ratio) {
  const { board, taken } = seizeMany(game.board, WHITE, ratio);
  game.board = board;
  game.lastFlips = taken.map(({ r, c }) => [r, c]);
  game.lastMove = null;
  sfx.flips(taken.length, true);
}

/** 连打挣脱。返回 true 表示没挣开。 */
async function maybeTap(force = false) {
  if (!game || !game.diff.tapEvery || game.diff.tapChance <= 0) return false;
  if (!force) {
    if (game.hostMoves < 1 || game.hostMoves % game.diff.tapEvery !== 0) return false;
    if (Math.random() > game.diff.tapChance) return false;
  }
  const token = tick;
  const target = game.diff.tapTarget;
  let left = target;
  game.tap = true;
  setPortrait("tease");
  const line = pick("tap");
  $("tap-text").textContent = line;
  $("tap-left").textContent = String(left);
  say(line);
  sfx.press();
  renderBoard();
  game._tapHit = () => {
    if (!game || !game.tap || !game._tapResolve) return;
    left -= 1;
    $("tap-left").textContent = String(Math.max(0, left));
    sfx.drum(1 - left / target);
    replay($("btn-tap"), "hit");
    if (left <= 0) resolveIf("_tapResolve", true);
  };
  runTimedFill($("tap-fill"), game.diff.tapWindowMs, () => game.tap);
  const won = await waitForPlayer("_tapResolve", game.diff.tapWindowMs, false);
  if (stale(token)) return false;
  game.tap = false;
  game._tapHit = null;
  if (won) {
    setPortrait("idle");
    sayKind("tapWin");
    sfx.relief();
  } else {
    game.yields += 1;
    // 只剩一两枚时不收棋，只记账，免得一次没挣开就直接清盘。
    const cell = countStones(game.board).white < 3 ? null : stealStone(game.board, WHITE);
    if (cell) {
      game.board[cell.r][cell.c] = BLACK;
      game.lastFlips = [[cell.r, cell.c]];
      game.lastMove = null;
    }
    setPortrait("win");
    sayKind("tapFail");
    charge("tap");
  }
  renderBoard();
  await sleep(won ? 700 : 1000);
  return !won;
}

/** 绯红侵蚀：整张台面往她的颜色里沉。返回 true 表示没压住。 */
async function maybeCrimson(force = false) {
  if (!game || !game.diff.honeyOnce || game.crimsonSeen) return false;
  if (!force && game.hostMoves < 1) return false;
  const token = tick;
  game.crimsonSeen = true;
  game.crimsonOn = true;
  setPortrait("tease");
  const line = pick("crimson");
  $("crimson-text").textContent = line;
  say(line);
  sfx.crimsonOn(CRIMSON_MS);
  renderBoard();
  replay($("wine"), "rise");
  runTimedFill($("crimson-fill"), CRIMSON_MS, () => game.crimsonOn);
  const stopped = await waitForPlayer("_crimsonResolve", CRIMSON_MS, false);
  if (stale(token)) return false;
  game.crimsonOn = false;
  sfx.crimsonOff();
  if (stopped) {
    setPortrait("caught");
    sayKind("crimsonStop");
    sfx.relief();
  } else {
    seize(0.28);
    game.yields += 1;
    setPortrait("win");
    sayKind("crimsonFail");
    charge("crimson");
  }
  renderBoard();
  await sleep(stopped ? 700 : 1100);
  return !stopped;
}

/** 特别压近。返回 true 表示没推开。 */
async function pressClose() {
  const token = tick;
  game.special = true;
  game.marked = null;
  setPortrait("tease");
  const line = pick("special");
  $("special-text").textContent = line;
  say(line);
  sfx.press();
  renderBoard();
  runTimedFill($("special-fill"), SPECIAL_MS, () => game.special);
  const failed = await waitForPlayer("_specialResolve", SPECIAL_MS, true);
  if (stale(token)) return false;
  game.special = false;
  game.followStreak = 0;
  if (failed) {
    seize(0.5);
    game.yields += 1;
    setPortrait("win");
    sayKind("specialFail");
    charge("special");
  } else {
    setPortrait("caught");
    sayKind("specialStop");
    sfx.relief();
  }
  renderBoard();
  await sleep(failed ? 1100 : 700);
  return failed;
}

/** 指路；连着听话三次就换成特别压近。返回 true 表示这回合压近过。 */
async function maybeTempt() {
  if (!game || game.diff.temptChance <= 0) return false;
  if (game.followStreak >= 3) {
    await pressClose();
    return true;
  }
  game.marked = null;
  if (Math.random() > game.diff.temptChance) return false;
  const cell = chooseTemptCell(game.board, WHITE);
  if (!cell) return false;
  game.marked = { r: cell.r, c: cell.c };
  setPortrait("tease");
  sayKind("tempt");
  sfx.invite();
  return false;
}

/** 交给她。返回 true 表示这一手已经由她替你落了。 */
async function maybeOffer() {
  if (!game || Math.random() > game.diff.offerChance) return false;
  if (!hasMove(game.board, WHITE)) return false;
  const token = tick;
  game.offer = true;
  setPortrait("tease");
  const line = pick("offer");
  $("offer-text").textContent = line;
  say(line);
  sfx.invite();
  renderBoard();
  const accepted = await waitForPlayer("_offerResolve", 0, false);
  if (stale(token)) return false;
  game.offer = false;
  if (!accepted) {
    setPortrait("idle");
    sayKind("offerNo");
    renderBoard();
    return false;
  }
  const move = chooseHelpfulMove(game.board, WHITE);
  if (move) playStone(move, WHITE);
  game.playerMoves += 1;
  game.yields += 1;
  game.proxyAccepted = true;
  game.followStreak = 0;
  game.marked = null;
  setPortrait("win");
  sayKind("offerYes");
  charge("offer");
  renderBoard();
  await wait(900);
  return true;
}

/** 好棋拦截：你挑中好位置，她劝你换一格。 */
async function maybeRedirect(r, c) {
  const keep = { r, c, followed: false };
  const every = game.diff.goodMoveEvery;
  if (!every || game.hostMoves < 1) return keep;
  if (game.hostMoves - game.lastGoodMoveHost < every) return keep;
  if (!isGoodMove(game.board, r, c)) return keep;
  const advice = chooseTemptCell(game.board, WHITE);
  if (!advice || (advice.r === r && advice.c === c)) return keep;

  const token = tick;
  game.lastGoodMoveHost = game.hostMoves;
  game.redirect = { r, c, advice };
  game.busy = true;
  setPortrait("tease");
  const line = pick("redirect");
  $("redirect-text").textContent = line;
  $("redirect-cell").textContent = `她要你改放第 ${advice.r + 1} 行第 ${advice.c + 1} 列`;
  say(line);
  sfx.invite();
  renderBoard();
  const followed = await waitForPlayer("_redirectResolve", 0, false);
  if (stale(token)) return { ...keep, aborted: true };
  game.redirect = null;
  game.busy = false;
  if (!followed) {
    setPortrait("idle");
    sayKind("redirectKeep");
    return { ...keep, talked: true };
  }
  game.yields += 1;
  setPortrait("win");
  sayKind("redirectFollow");
  charge("redirect");
  return { r: advice.r, c: advice.c, followed: true, talked: true };
}

/* ---------- 回合 ---------- */

function hostChatter(move) {
  const { black, white } = countStones(game.board);
  const corner = (move.r === 0 || move.r === 7) && (move.c === 0 || move.c === 7);
  if (corner) sayKind("hostCorner");
  else if (white - black >= 8) chatter("hostBehind");
  else if (black + white >= 48) chatter("hostLate");
  else chatter("hostMove");
}

async function hostTurn() {
  if (!game || game.over) return;
  const token = tick;
  game.busy = true;
  game.turn = BLACK;
  game.marked = null;
  ui.turnHint.textContent = game.hostMoves ? HINT.thinking : HINT.first;
  renderBoard();
  await wait(420);
  if (stale(token)) return;

  if (!hasMove(game.board, BLACK)) {
    if (isGameOver(game.board)) {
      endGame();
      return;
    }
    ui.turnHint.textContent = HINT.passHost;
    sayKind("passHost");
    await wait(900);
    if (stale(token)) return;
    await playerTurn();
    return;
  }

  const { depth, endgameEmpty, timeMs, perfect } = game.diff;
  const move = await thinkMove(game.board, BLACK, { depth, endgameEmpty, timeMs, perfect });
  if (stale(token)) return;
  const played = move && playStone(move, BLACK);
  if (!played) {
    await playerTurn();
    return;
  }
  game.hostMoves += 1;
  if (played.flips.length >= BIG_FLIP) {
    setPortrait("win");
    sayKind("bigFlip");
    charge("bigFlip");
  } else {
    setPortrait("idle");
    hostChatter(move);
  }
  renderBoard();
  await wait(played.flips.length >= BIG_FLIP ? 900 : 420);
  if (stale(token)) return;
  maybeCurtain();
  const cheated = await maybeCheat();
  if (stale(token) || game.over) return;
  if (cheated) {
    await wait(900);
    if (stale(token)) return;
  }
  await playerTurn();
}

/** 事件可能把白子抹到无处可下；先看终局，再看要不要跳过。返回 true 表示回合已移交。 */
async function handOver(token) {
  if (isGameOver(game.board)) {
    endGame();
    return true;
  }
  if (hasMove(game.board, WHITE)) return false;
  ui.turnHint.textContent = HINT.passYou;
  sayKind("passPlayer");
  renderBoard();
  await wait(1000);
  if (stale(token)) return true;
  await hostTurn();
  return true;
}

async function playerTurn() {
  if (!game || game.over) return;
  const token = tick;
  game.turn = WHITE;
  game.busy = true;
  if (await handOver(token)) return;
  if (stale(token)) return;

  if (game.skipNextPlayer) {
    game.skipNextPlayer = false;
    ui.turnHint.textContent = HINT.skipped;
    sayKind("skip");
    renderBoard();
    await wait(1100);
    if (stale(token)) return;
    await hostTurn();
    return;
  }

  // 没挣开就直接轮到她。
  const held = await maybeTap();
  if (stale(token)) return;
  if (held) {
    await hostTurn();
    return;
  }

  await maybeCrimson();
  if (stale(token)) return;
  const pressed = await maybeTempt();
  if (stale(token)) return;
  if (await handOver(token)) return;
  if (stale(token)) return;

  if (!pressed) {
    const taken = await maybeOffer();
    if (stale(token)) return;
    if (taken) {
      await hostTurn();
      return;
    }
    await maybePopup();
    if (stale(token)) return;
  }

  game.busy = false;
  ui.turnHint.textContent = HINT.yours;
  if (!game.marked) chatter("idle");
  renderBoard();
}

function commitPlayerMove(r, c, talked = false) {
  const followed = Boolean(game.marked && game.marked.r === r && game.marked.c === c);
  const refused = Boolean(game.marked && !followed);
  game.busy = true;
  if (!playStone({ r, c }, WHITE)) {
    game.busy = false;
    return false;
  }
  game.playerMoves += 1;
  game.marked = null;
  if (followed) {
    game.yields += 1;
    game.followStreak += 1;
    setPortrait("tease");
    if (!talked) sayKind("follow");
    charge("follow");
  } else {
    game.followStreak = 0;
    const { black, white } = countStones(game.board);
    const corner = (r === 0 || r === 7) && (c === 0 || c === 7);
    if (talked) {
      // 刚刚已经为这一手说过话了。
    } else if (refused) {
      sayKind("resist");
    } else if (corner) {
      setPortrait("caught");
      sayKind("playerCorner");
    } else {
      chatter(white > black ? "playerGood" : "playerBad");
    }
  }
  ui.turnHint.textContent = HINT.thinking;
  renderBoard();
  return true;
}

async function onCell(r, c) {
  if (!game || game.busy || game.over || game.turn !== WHITE || blocking()) return;
  if (game.curtain && c >= game.curtain.from && c <= game.curtain.to) return;
  if (!applyMove(game.board, r, c, WHITE)) return;
  const token = tick;
  const choice = await maybeRedirect(r, c);
  if (choice.aborted || stale(token) || game.over) return;
  if (!commitPlayerMove(choice.r, choice.c, choice.talked)) {
    renderBoard();
    return;
  }
  await wait(choice.talked ? 900 : 420);
  if (stale(token)) return;
  if (isGameOver(game.board)) {
    endGame();
    return;
  }
  await hostTurn();
}

/* ---------- 结算与开局 ---------- */

function endGame() {
  if (!game || game.over) return;
  game.over = true;
  game.busy = true;
  game.cheat = null;
  game.popup = false;
  game.curtain = null;
  hideEvents();
  sfx.crimsonOff();

  const { black, white } = countStones(game.board);
  const settlement = settleTribute({
    hostStones: black,
    playerStones: white,
    pointsPerStone: game.diff.pointsPerStone,
    yields: game.yields,
    proxyAccepted: game.proxyAccepted,
  });
  const receipt = buildReceipt({
    settlement,
    entries: game.entries,
    hostStones: black,
    playerStones: white,
    pointsPerStone: game.diff.pointsPerStone,
  });
  // 加单在对局里已经实时入账，这里只补棋差。
  store.tribute += receipt.due;
  store.night += receipt.due;

  const outcome = black > white ? "win" : white > black ? "lose" : "draw";
  const spotless = outcome === "lose" && !game.entries.length;
  const face = { win: "win", lose: "caught", draw: "idle" }[outcome];
  setPortrait(face);
  $("result-portrait").src = PORTRAIT[face];
  const line = pick(spotless ? "cleanWin" : outcome);
  say(line);

  const { rank, next, missing } = rankFor(store.tribute);
  const { rank: before } = rankFor(game.startTribute);
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  $("result-title").textContent = {
    win: "这局归她",
    lose: spotless ? "你赢了，还没花钱" : "这局归你，单子归你",
    draw: "平手，单子照算",
  }[outcome];
  $("result-line").textContent = line;
  $("receipt-meta").textContent =
    `${now.getMonth() + 1}月${now.getDate()}日 ${pad(now.getHours())}:${pad(now.getMinutes())}　第 ${store.round} 局　${game.diff.name} 底注 ×${STAKES[game.diff.id]}`;
  $("receipt-rows").replaceChildren(...receipt.rows.map((row) => billRow(row)));
  $("receipt-next").textContent = next ? formatYuan(missing) : "到顶了";
  $("receipt-foot").textContent = rank.line;
  $("stamp").classList.toggle("fresh", rank.name !== before.name);
  store.round += 1;
  renderBoard();
  show(ui.result);
  rollTo($("receipt-total"), receipt.total, { from: 0, ms: 1100 });
  sfx.finale(outcome === "win");
}

async function beginMatch(diffId, again = false) {
  cancelPending();
  tick += 1;
  const token = tick;
  game = freshGame(diffId);
  game.startTribute = store.tribute;
  lineHoldUntil = 0;
  show(ui.play);
  ui.tabList.replaceChildren();
  ui.tabEmpty.hidden = false;
  ui.tabEmpty.textContent = store.night > 0 ? "前面几笔，她都记着。" : "单子还是空的。她在看酒单。";
  ui.tabTotal.dataset.value = String(store.night);
  ui.tabTotal.textContent = formatYuan(store.night);
  buildBoard();
  setPortrait("idle");
  sayKind(again ? "restart" : "greet");
  ui.turnHint.textContent = HINT.first;
  renderBoard();
  await wait(1100);
  if (stale(token)) return;
  await hostTurn();
}

function goTitle() {
  cancelPending();
  tick += 1;
  game = null;
  setPortrait("idle");
  $("title-line").textContent = pick("greet");
  show(ui.title);
  renderTop();
}

/* ---------- 交互绑定 ---------- */

function fillHowto() {
  $("howto-list").innerHTML = HOWTO.map((t) => `<li>${t}</li>`).join("");
}

function openHowto() {
  ui.howto.hidden = false;
}

function closeHowto() {
  ui.howto.hidden = true;
}

function toggleSound() {
  store.sound = !store.sound;
  sfx.sync();
  sfx.click();
  renderTop();
}

function catchHer() {
  if (!game || !game.cheat) return;
  if (game.popup) {
    sayKind("popupBlock");
    return;
  }
  resolveCheat(true);
  resolveIf("_cheatResolve");
}

/** 「不听她的」：眼前是什么，就推掉什么。 */
function refuse() {
  if (!game) return;
  if (game.special) resolveIf("_specialResolve", false);
  else if (game.offer) resolveIf("_offerResolve", false);
  else if (game.redirect) resolveIf("_redirectResolve", false);
  else if (game.crimsonOn) resolveIf("_crimsonResolve", true);
  else if (game.marked && !game.busy && game.turn === WHITE) {
    game.marked = null;
    game.followStreak = 0;
    setPortrait("tease");
    sayKind("resist");
    sfx.click();
    renderBoard();
  }
}

function closePopup() {
  if (!game) return;
  game.popup = false;
  sfx.click();
  renderBoard();
}

function bind() {
  const on = (id, handler) => $(id).addEventListener("click", handler);
  on("btn-enter", () => {
    sessionStorage.setItem("jy-adult", "1");
    sfx.click();
    goTitle();
  });
  on("btn-leave", () => show(ui.leave));
  on("btn-back-gate", () => show(ui.gate));
  document.querySelectorAll("[data-diff]").forEach((el) => {
    el.addEventListener("click", () => beginMatch(el.dataset.diff));
  });
  on("btn-howto", openHowto);
  on("btn-howto-play", openHowto);
  on("btn-howto-close", closeHowto);
  ui.howto.addEventListener("click", (event) => {
    if (event.target === ui.howto) closeHowto();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeHowto();
  });
  ui.soundBtn.addEventListener("click", toggleSound);
  ui.soundPlayBtn.addEventListener("click", toggleSound);
  ui.objectBtn.addEventListener("click", catchHer);
  ui.rejectBtn.addEventListener("click", refuse);
  ui.skipBtn.addEventListener("click", () => {
    typewriter.finish();
    if (game) game.skipWait = true;
  });
  const again = () => beginMatch(game ? game.diff.id : "normal", true);
  ui.restartBtn.addEventListener("click", again);
  on("btn-again", again);
  on("btn-quit", goTitle);
  on("btn-title", goTitle);
  on("btn-popup-close", closePopup);
  on("btn-stop", () => resolveIf("_specialResolve", false));
  on("btn-offer-yes", () => resolveIf("_offerResolve", true));
  on("btn-offer-no", () => resolveIf("_offerResolve", false));
  on("btn-tap", () => game && game._tapHit && game._tapHit());
  on("btn-crimson-stop", () => resolveIf("_crimsonResolve", true));
  on("btn-redirect-follow", () => resolveIf("_redirectResolve", true));
  on("btn-redirect-keep", () => resolveIf("_redirectResolve", false));
  ui.curtainBtn.addEventListener("click", () => {
    if (!game) return;
    game.curtain = null;
    sfx.curtain();
    renderBoard();
  });
  ui.legalToggle.addEventListener("click", () => {
    if (!game) return;
    game.showLegal = !game.showLegal;
    renderBoard();
  });
  ui.speech.addEventListener("click", () => typewriter.finish());
}

/* ---------- 调试入口（?debug） ---------- */

function debugApi() {
  /** 强制触发的事件不在正常回合流程里，结束后把棋还给玩家。 */
  const settle = async (event) => {
    const token = tick;
    const result = await event;
    if (stale(token) || game.over || game.turn !== WHITE || blocking()) return result;
    if (await handOver(token)) return result;
    if (stale(token)) return result;
    game.busy = false;
    ui.turnHint.textContent = HINT.yours;
    renderBoard();
    return result;
  };
  const tweak = (patch) => {
    game.diff = { ...game.diff, ...patch };
    game.turn = WHITE;
    game.busy = true;
  };
  return {
    get game() {
      return game;
    },
    start: beginMatch,
    click: onCell,
    object: catchHer,
    closePopup,
    stop: () => resolveIf("_specialResolve", false),
    offer: (yes) => resolveIf("_offerResolve", Boolean(yes)),
    tap: () => game && game._tapHit && game._tapHit(),
    stopCrimson: () => resolveIf("_crimsonResolve", true),
    redirect: (follow) => resolveIf("_redirectResolve", Boolean(follow)),
    forceCheat(fake = false) {
      const cell = stealStone(game.board, WHITE);
      return cell ? settle(openCheatWindow(cell, fake)) : null;
    },
    forceSpecial() {
      tweak({ temptChance: 1 });
      game.followStreak = 3;
      return settle(maybeTempt());
    },
    forceOffer() {
      tweak({ offerChance: 1 });
      return settle(maybeOffer());
    },
    forceTap() {
      tweak({ tapEvery: 1, tapChance: 1, tapTarget: game.diff.tapTarget || 12, tapWindowMs: game.diff.tapWindowMs || 4000 });
      return settle(maybeTap(true));
    },
    forceCrimson() {
      tweak({ honeyOnce: true });
      game.crimsonSeen = false;
      return settle(maybeCrimson(true));
    },
    forcePopup: () => maybePopup(true),
    forceEnd: endGame,
    snapshot() {
      if (!game) return null;
      const { black, white } = countStones(game.board);
      return {
        black,
        white,
        turn: game.turn,
        busy: game.busy,
        over: game.over,
        yields: game.yields,
        entries: game.entries.length,
        cheat: game.cheat,
        marked: game.marked,
        popup: game.popup,
        special: game.special,
        offer: game.offer,
        tap: game.tap,
        crimsonOn: game.crimsonOn,
        redirect: game.redirect,
        curtain: game.curtain,
        skipNextPlayer: game.skipNextPlayer,
        portrait: game.portrait,
        line: game.line,
        board: cloneBoard(game.board),
      };
    },
    legal: () => (game ? legalMoves(game.board, WHITE) : []),
    settleTribute,
    DIFFICULTIES,
  };
}

function boot() {
  fillHowto();
  bind();
  if (sessionStorage.getItem("jy-adult") === "1") {
    goTitle();
  } else {
    renderTop();
    show(ui.gate);
  }
  if (new URLSearchParams(location.search).has("debug")) {
    window.__jiangye = debugApi();
  }
}

boot();
