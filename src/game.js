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
  stealStone,
} from "./ai.js";
import { createAudio } from "./audio.js";
import {
  BIG_FLIP,
  FLIP_FEE,
  STAKES,
  accountState,
  answerQuote,
  buildClearing,
  confirmLabel,
  finalLine,
  flipFee,
  formatYuan,
  groupEntries,
  makeLine,
  makeQuote,
  nightKey,
  openAccount,
  pay,
  poolAmount,
  poolBurst,
  poolSettled,
  priceOf,
  quoteAmount,
  rankFor,
  rateOf,
  shouldAsk,
  slipRoom,
  hang,
  signClause,
  sumLines,
} from "./bill.js";
import { HOWTO, LINES, pick } from "./dialogue.js";
import { billRow, createTypewriter, replay, rollTo } from "./stage.js";

const PORTRAIT = {
  idle: "assets/host-idle.jpg",
  tease: "assets/host-tease.jpg",
  caught: "assets/host-caught.jpg",
  win: "assets/host-win.jpg",
};

const MOOD = { idle: "看着你", tease: "朝你伸手", caught: "被你抓住", win: "收下了" };

const HINT = {
  first: "她先手",
  thinking: "她在挑地方",
  yours: "到你了",
  odd: "有颗子不对劲",
  passHost: "她停一手",
  passYou: "你没处落子",
  skipped: "这一手归她了",
};

const PRESS_MS = 4200;
/** 代下、代付之间至少隔几手。 */
const DROP_GAP = 3;
/** 这么多手没人签字，她会自己来要一张。 */
const QUIET_LIMIT = 6;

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
  tab: $("tab"),
  balance: $("acct-balance"),
  delta: $("acct-delta"),
  bar: $("acct-bar"),
  barFill: $("acct-fill"),
  state: $("acct-state"),
  percent: $("acct-pct"),
  opening: $("acct-opening"),
  pending: $("acct-pending"),
  tabList: $("tab-list"),
  tabEmpty: $("tab-empty"),
  board: $("board"),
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
  pool: $("pool"),
  redirect: $("redirect"),
  special: $("special"),
  offer: $("offer"),
  clause: $("clause"),
  slip: $("slip"),
  slipBtn: $("btn-slip"),
  quote: $("quote"),
  quoteBtn: $("btn-quote"),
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
/** 只给 ?debug=1 用：关掉随机事件。 */
let calm = false;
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

function say(line) {
  typewriter.say(line);
  replay(ui.speech, "fresh");
  // 说完再留一口气，闲聊不能抢。
  lineHoldUntil = Date.now() + 400 + line.length * 35;
  if (game) game.line = line;
}

/** 钱交得越多，她话越短。 */
function lineFor(kind) {
  const cold = `${kind}Cold`;
  return pick(game && LINES[cold] && accountState(game.account).chill >= 2 ? cold : kind);
}

function sayKind(kind) {
  say(lineFor(kind));
}

/** 可有可无的话：上一句还没落地就不说；账户见底之后，她大多懒得开口。 */
function chatter(kind) {
  if (Date.now() < lineHoldUntil) return;
  if (game && accountState(game.account).empty && Math.random() < 0.5) return;
  sayKind(kind);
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
    ui.pool,
    ui.redirect,
    ui.offer,
    ui.clause,
    ui.slip,
    ui.quote,
    ui.timer,
    ui.curtainBtn,
  ]) {
    el.hidden = true;
  }
}

function cancelPending() {
  stopWorker();
  hideEvents();
  sfx.poolOff();
  for (const key of ["_cheatResolve", "_popupResolve", "_offerResolve", "_specialResolve", "_tapResolve"]) {
    resolveIf(key);
  }
  for (const key of ["_poolResolve", "_clauseResolve", "_redirectResolve", "_slipResolve", "_quoteResolve"]) {
    resolveIf(key);
  }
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
    account: openAccount(diff.id),
    pending: [],
    lastAsk: 0,
    flipTimes: 1,
    clauseSeen: false,
    afterCheat: null,
    board: createBoard(),
    turn: BLACK,
    hostMoves: 0,
    playerMoves: 0,
    followStreak: 0,
    lastDrop: -DROP_GAP,
    proxyAccepted: false,
    skipNextPlayer: false,
    showLegal: !diff.hideLegal,
    marked: null,
    stolen: null,
    cheat: null,
    popup: false,
    curtain: null,
    special: false,
    offer: false,
    tap: false,
    pool: null,
    clause: false,
    redirect: null,
    slip: null,
    quote: null,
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
        game.pool ||
        game.clause ||
        game.redirect ||
        game.slip ||
        game.quote),
  );
}

/* ---------- 顶栏、账户、棋盘 ---------- */

function setAll(selector, text) {
  document.querySelectorAll(selector).forEach((el) => {
    el.textContent = text;
  });
}

function renderTop() {
  const total = store.tribute;
  const { rank, next } = rankFor(total);
  setAll(".total-num", formatYuan(total));
  setAll(".night-num", formatYuan(store.night));
  setAll(".rank-name", rank.name);
  setAll(
    ".rank-next",
    next ? `再交 ${formatYuan(next.need - total)}，档案改成「${next.name}」。` : "到底了。只剩编号，没有名字。",
  );
  const sound = `声音 ${store.sound ? "开" : "关"}`;
  ui.soundBtn.textContent = sound;
  ui.soundPlayBtn.textContent = sound;
  if (!game) return;
  const { black, white } = countStones(game.board);
  ui.youCount.textContent = String(white);
  ui.hostCount.textContent = String(black);
  ui.diffLabel.textContent = game.diff.name;
  ui.stakeLabel.textContent = `底注 ${STAKES[game.diff.id].label}`;
  ui.legalToggle.textContent = `提示 ${game.showLegal ? "开" : "关"}`;
}

/** 左栏：余额、血条、挂账、最近几笔。taken 是刚划走的数，会在余额旁边亮一下。 */
function renderAccount(taken = 0) {
  if (!game) return;
  const { account, pending } = game;
  const state = accountState(account);
  if (taken) rollTo(ui.balance, account.balance, { ms: 900 });
  else {
    ui.balance.dataset.value = String(account.balance);
    ui.balance.textContent = formatYuan(account.balance);
  }
  ui.barFill.style.width = `${state.percent}%`;
  ui.bar.setAttribute("aria-valuenow", String(state.percent));
  ui.percent.textContent = `${state.percent}%`;
  ui.tab.classList.toggle("warning", state.warning);
  ui.tab.classList.toggle("overdrawn", state.empty);
  ui.state.textContent = state.overdrawn ? "透支 · 欠条" : state.empty ? "已见底" : state.warning ? "余额告急" : "可用";
  ui.opening.textContent = formatYuan(account.opening);
  ui.pending.hidden = !pending.length;
  ui.pending.textContent = `挂账 ${pending.length} 笔 · ${formatYuan(sumLines(pending))}`;
  ui.tabEmpty.hidden = account.entries.length > 0;
  ui.tabList.replaceChildren(...account.entries.slice(-5).reverse().map((entry) => billRow(entry)));
  if (taken) {
    ui.delta.textContent = formatYuan(-taken);
    replay(ui.delta, "show");
    replay(ui.tab, "hit");
  }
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

  const layered = blocking();
  ui.objectBtn.disabled = !game.cheat || layered || game.over;
  ui.objectBtn.classList.toggle("hot", !ui.objectBtn.disabled);
  ui.rejectBtn.disabled = !(game.offer || game.special || game.marked || game.redirect || game.clause);
  ui.special.hidden = !game.special;
  ui.popup.hidden = !game.popup;
  ui.timer.hidden = !game.cheat;
  ui.tap.hidden = !game.tap;
  ui.pool.hidden = !game.pool;
  ui.clause.hidden = !game.clause;
  ui.redirect.hidden = !game.redirect;
  ui.offer.hidden = !game.offer;
  ui.slip.hidden = !game.slip;
  ui.quote.hidden = !game.quote;
  // 帘子和任何弹层互斥，不会半遮半露。
  ui.curtainBtn.hidden = !game.curtain || layered;
  ui.curtainBtn.classList.toggle("right", Boolean(game.curtain && game.curtain.from > 0));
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

/* ---------- 划款：所有的钱都从这里走 ---------- */

/** 真正扣钱。只会在玩家按下确认之后被调用。 */
function deduct(lines, yielded = false) {
  const before = rankFor(store.tribute).index;
  const wasOverdrawn = accountState(game.account).overdrawn;
  const amount = pay(game.account, lines, { yielded });
  if (!amount) return 0;
  store.tribute += amount;
  store.night += amount;
  game.lastAsk = game.hostMoves;
  sfx.confirm();
  sfx.drain(amount);
  renderAccount(amount);
  renderTop();

  const large = amount >= game.account.opening * 0.15;
  setPortrait(large || accountState(game.account).overdrawn ? "win" : "idle");
  if (rankFor(store.tribute).index > before) sayKind("rankDown");
  else if (!wasOverdrawn && accountState(game.account).overdrawn) sayKind("overdrawn");
  else if (large && Math.random() < 0.55) sayKind("approve");
  else sayKind("paid");
  return amount;
}

/** 现在该不该把单子递过去。soft：重要，但也不能一手接一手地弹。 */
/** 这一阶段还容不容得下一次签字。会逼人签字的事件都先问它。 */
function hasRoom() {
  return game.account.confirms < slipRoom(game.hostMoves);
}

function mayAsk(force) {
  const { account, hostMoves, lastAsk, pending } = game;
  if (force === true) return true;
  const roomy = hasRoom() && hostMoves - lastAsk >= 2;
  if (force === "soft") return roomy;
  return shouldAsk({ hostMoves, lastAsk, confirms: account.confirms, pending: pending.length });
}

function paintSlip(lines, line) {
  const { account } = game;
  const amount = sumLines(lines);
  const after = account.balance - amount;
  $("slip-line").textContent = line;
  $("slip-rows").replaceChildren(...groupEntries(lines).map((row) => billRow(row)));
  $("slip-total").textContent = formatYuan(amount);
  $("slip-after-label").textContent = after < 0 ? "划出后透支" : "划出后余额";
  $("slip-after").textContent = formatYuan(after);
  ui.slip.classList.toggle("debt", after < 0);
  ui.slipBtn.textContent = confirmLabel(account, amount);
}

/**
 * 她要一笔钱。还没到递单的时候就先挂账，挂账不动余额；
 * 递了单就等玩家亲手按，不催、不超时。返回 true 表示已经划走。
 */
async function demand(lines, { force = false, yielded = false, line } = {}) {
  if (!game) return false;
  const token = tick;
  if (!yielded) hang(game.pending, lines);
  if (game.slip || game.quote || (!yielded && (!game.pending.length || !mayAsk(force)))) {
    renderAccount();
    return false;
  }
  // 主动屈服只签按钮上写的那个数，不夹带旧账。
  const bill = yielded ? lines : game.pending;
  paintSlip(bill, line || lineFor("slip"));
  game.slip = bill;
  sfx.popup();
  renderAccount();
  renderBoard();
  ui.slipBtn.focus({ preventScroll: true });
  const agreed = await waitForPlayer("_slipResolve", 0, false);
  if (stale(token) || !agreed) return false;
  game.slip = null;
  if (!yielded) game.pending = [];
  deduct(bill, yielded);
  renderBoard();
  await sleep(850);
  return !stale(token);
}

function paintQuote() {
  const { quote, account } = game;
  $("quote-reason").textContent = quote.reason;
  $("quote-tiers").replaceChildren(
    ...quote.tiers.map((tier, index) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tier num";
      btn.textContent = formatYuan(tier.amount);
      btn.disabled = tier.rejected;
      btn.classList.toggle("rejected", tier.rejected);
      btn.classList.toggle("chosen", quote.chosen === index);
      btn.setAttribute("aria-pressed", String(quote.chosen === index));
      btn.addEventListener("click", () => chooseTier(index));
      return btn;
    }),
  );
  const amount = quoteAmount(quote);
  ui.quoteBtn.disabled = !amount;
  ui.quoteBtn.textContent = amount ? confirmLabel(account, amount) : quote.refusals ? "重选一档" : "先选一档";
}

function chooseTier(index) {
  if (!game || !game.quote) return;
  const answer = answerQuote(game.quote, index);
  if (answer === "ignored") return;
  if (answer === "rejected") {
    $("quote-line").textContent = pick("quoteReject");
    setPortrait("win");
    sfx.reject();
    replay(ui.quote.firstElementChild, "deny");
  } else {
    sfx.click();
  }
  paintQuote();
}

/** 让玩家自己报价。最低一档一定被打回。弹得太密就退成普通挂账。 */
async function askQuote(kind, force = false) {
  if (!game) return false;
  if (game.slip || game.quote || (!force && !mayAsk("soft"))) {
    return demand([makeLine(kind, game.diff.id)]);
  }
  const token = tick;
  game.quote = makeQuote(kind, game.diff.id);
  $("quote-line").textContent = pick("quote");
  setPortrait("tease");
  paintQuote();
  sfx.popup();
  renderBoard();
  const agreed = await waitForPlayer("_quoteResolve", 0, false);
  if (stale(token) || !agreed) return false;
  const amount = quoteAmount(game.quote);
  game.quote = null;
  deduct([makeLine(kind, game.diff.id, { amount })]);
  renderBoard();
  await sleep(850);
  return !stale(token);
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
    if (!blocking()) spent += now - last;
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
    game.afterCheat = "fake";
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
    game.afterCheat = "steal";
  }
  renderBoard();
}

async function maybeCheat() {
  if (!game || calm) return false;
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
  const token = tick;
  if (!fake) {
    game.board[cell.r][cell.c] = BLACK;
    game.lastFlips = [[cell.r, cell.c]];
    game.lastMove = null;
  }
  game.curtain = null;
  game.stolen = { r: cell.r, c: cell.c };
  game.cheat = { r: cell.r, c: cell.c, fake };
  game.afterCheat = null;
  game.turn = WHITE;
  game.busy = false;
  setPortrait("tease");
  sayKind("cheatStart");
  sfx.stamp();
  ui.turnHint.textContent = HINT.odd;
  ui.timerFill.style.width = "100%";
  renderBoard();
  maybePopup();
  const done = waitForPlayer("_cheatResolve", 0);
  startCheatTimer();
  await done;
  if (stale(token)) return;
  const due = game.afterCheat;
  game.afterCheat = null;
  if (!due) return;
  await wait(700);
  if (stale(token)) return;
  if (due === "fake") await askQuote("fake");
  else await demand([makeLine("steal", game.diff.id)], { force: "soft" });
}

/* ---------- 代付请求与帘子 ---------- */

/** 她把购物车推过来。付不付都行，但它就挡在那儿。 */
/** 代下和代付都是她临时起意：开局先让人下两手，两次之间也得隔开。 */
function mayDrop(chance) {
  if (calm || !hasRoom() || game.hostMoves < 2 || game.hostMoves - game.lastDrop < DROP_GAP) return false;
  return Math.random() <= chance;
}

function maybePopup(force = false) {
  if (!game || game.popup) return false;
  if (!force && !mayDrop(game.diff.popupChance)) return false;
  game.popup = true;
  game.lastDrop = game.hostMoves;
  game.curtain = null;
  $("popup-text").textContent = pick("cart");
  $("btn-popup-pay").textContent = `代付 ${formatYuan(priceOf("cart", game.diff.id))}`;
  chatter("popup");
  sfx.popup();
  renderBoard();
  return true;
}

async function answerPopup(payIt) {
  if (!game || !game.popup) return;
  const token = tick;
  game.popup = false;
  if (!payIt) {
    sfx.click();
    sayKind("popupClose");
    renderBoard();
    return;
  }
  await demand([makeLine("cart", game.diff.id)], { force: true });
  if (!stale(token)) renderBoard();
}

function maybeCurtain(force = false) {
  if (!game || game.popup) return;
  if (!force && Math.random() >= game.diff.curtainChance) return;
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

/* ---------- 压迫事件：都有两条路，硬扛，或者交钱 ---------- */

/** 她一次抹掉一片白子。 */
function seize(ratio) {
  const { board, taken } = seizeMany(game.board, WHITE, ratio);
  game.board = board;
  game.lastFlips = taken.map(({ r, c }) => [r, c]);
  game.lastMove = null;
  sfx.flips(taken.length, true);
}

/** 扣手腕。返回 null 没发生 / "held" 这一手没了 / "free" 还能下。 */
async function maybeTap(force = false) {
  const { diff } = game;
  if (!force) {
    if (calm || !hasRoom() || !diff.tapEvery || !game.hostMoves || game.hostMoves % diff.tapEvery !== 0) return null;
    if (Math.random() > diff.tapChance) return null;
  }
  const token = tick;
  const target = diff.tapTarget;
  const price = priceOf("tapYield", diff.id);
  let left = target;
  game.tap = true;
  const line = pick("tap");
  $("tap-text").textContent = line;
  $("tap-left").textContent = String(left);
  $("btn-tap-yield").textContent = `不挣了 · 直接交 ${formatYuan(price)}`;
  setPortrait("tease");
  say(line);
  sfx.press();
  game._tapHit = () => {
    if (!game || !game.tap || left <= 0) return;
    left -= 1;
    $("tap-left").textContent = String(left);
    sfx.drum(1 - left / target);
    replay($("btn-tap"), "hit");
    if (left <= 0) resolveIf("_tapResolve", "free");
  };
  renderBoard();
  runTimedFill($("tap-fill"), diff.tapWindowMs, () => game.tap);
  const result = await waitForPlayer("_tapResolve", diff.tapWindowMs, "held");
  if (stale(token)) return null;
  game.tap = false;
  game._tapHit = null;

  if (result === "yield") {
    sayKind("tapYield");
    renderBoard();
    await demand([makeLine("tapYield", diff.id, { amount: price })], { force: true, yielded: true });
    return "free";
  }
  if (result === "free") {
    setPortrait("caught");
    sayKind("tapWin");
    sfx.relief();
    renderBoard();
    return "free";
  }
  setPortrait("win");
  sayKind("tapFail");
  const cell = countStones(game.board).white >= 3 && stealStone(game.board, WHITE);
  if (cell) {
    game.board[cell.r][cell.c] = BLACK;
    game.lastFlips = [[cell.r, cell.c]];
    game.lastMove = null;
  }
  sfx.snap();
  renderBoard();
  await wait(900);
  if (stale(token)) return null;
  await demand([makeLine("tap", diff.id)], { force: "soft" });
  return "held";
}

/** 滚动征收池：数字每秒往上滚。压住只留起步价，交了就停，拖到底加五成再抹掉一片子。 */
async function maybePool(force = false) {
  const { diff } = game;
  if (!force) {
    if (calm || !hasRoom() || !diff.poolEvery || !game.hostMoves || game.hostMoves % diff.poolEvery !== 0) return false;
  }
  const token = tick;
  const start = Date.now();
  const amountNow = () => poolAmount(diff.id, (Date.now() - start) / 1000);
  let left = diff.resistTaps;
  let shown = amountNow();
  game.pool = { amount: shown };
  const line = pick("pool");
  $("pool-text").textContent = line;
  $("pool-left").textContent = String(left);
  const paint = () => {
    $("pool-amount").textContent = formatYuan(shown);
    $("btn-pool-yield").textContent = `不压了 · 直接交 ${formatYuan(shown)}`;
  };
  paint();
  $("pool-press").style.setProperty("--p", "0");
  setPortrait("tease");
  say(line);
  sfx.poolOn(diff.poolMs);
  game._poolHit = () => {
    if (!game || !game.pool || left <= 0) return;
    left -= 1;
    $("pool-left").textContent = String(left);
    sfx.click();
    replay($("btn-pool-stop"), "hit");
    if (left <= 0) resolveIf("_poolResolve", "stop");
  };
  renderBoard();
  runTimedFill($("pool-fill"), diff.poolMs, () => game.pool);
  const roll = () => {
    if (stale(token) || !game.pool) return;
    const progress = Math.min(1, (Date.now() - start) / diff.poolMs);
    $("pool-press").style.setProperty("--p", progress.toFixed(3));
    const next = amountNow();
    if (next !== shown) {
      shown = next;
      game.pool.amount = next;
      paint();
      sfx.poolTick(progress);
      replay($("pool-amount"), "tick");
    }
    setTimeout(roll, 100);
  };
  roll();
  const result = await waitForPlayer("_poolResolve", diff.poolMs, "burst");
  if (stale(token)) return false;
  game.pool = null;
  game._poolHit = null;
  sfx.poolOff();

  if (result === "yield") {
    sayKind("poolYield");
    renderBoard();
    await demand([makeLine("poolYield", diff.id, { amount: shown })], { force: true, yielded: true });
  } else if (result === "stop") {
    setPortrait("idle");
    sayKind("poolStop");
    sfx.relief();
    renderBoard();
    await demand([makeLine("pool", diff.id, { amount: poolSettled(diff.id) })]);
  } else {
    setPortrait("win");
    sayKind("poolBurst");
    if (countStones(game.board).white >= 4) seize(0.25);
    renderBoard();
    await wait(900);
    if (stale(token)) return false;
    const amount = poolBurst(diff.id, diff.poolMs / 1000);
    await demand([makeLine("pool", diff.id, { amount })], { force: true });
  }
  return true;
}

/** 连着听她几手，她就贴上来。 */
async function maybePress(force = false) {
  const { diff } = game;
  if (!force && (calm || !hasRoom() || !diff.pressEvery || game.followStreak < diff.pressEvery)) return false;
  const token = tick;
  const price = priceOf("pressYield", diff.id);
  game.followStreak = 0;
  game.marked = null;
  game.special = true;
  const line = pick("press");
  $("special-text").textContent = line;
  $("btn-special-yield").textContent = `不躲了 · 直接交 ${formatYuan(price)}`;
  setPortrait("tease");
  say(line);
  sfx.press();
  renderBoard();
  runTimedFill($("special-fill"), PRESS_MS, () => game.special);
  const result = await waitForPlayer("_specialResolve", PRESS_MS, "held");
  if (stale(token)) return false;
  game.special = false;

  if (result === "yield") {
    sayKind("pressYield");
    renderBoard();
    await demand([makeLine("pressYield", diff.id, { amount: price })], { force: true, yielded: true });
  } else if (result === "stop") {
    setPortrait("caught");
    sayKind("pressStop");
    sfx.relief();
    renderBoard();
  } else {
    setPortrait("win");
    sayKind("pressFail");
    if (countStones(game.board).white >= 3) seize(0.5);
    renderBoard();
    await wait(900);
    if (stale(token)) return false;
    await demand([makeLine("press", diff.id)], { force: "soft" });
  }
  return true;
}

/** 一局一次。同意就翻倍；不同意，照样翻倍，再加一笔顶嘴费。 */
async function maybeClause(force = false) {
  if (!force) {
    if (calm || game.clauseSeen || game.hostMoves < 5) return false;
    if (game.hostMoves < 8 && Math.random() < 0.5) return false;
  }
  const token = tick;
  const fee = FLIP_FEE * rateOf(game.diff.id);
  game.clauseSeen = true;
  game.clause = true;
  const line = pick("clause");
  $("clause-text").textContent = line;
  $("clause-old").textContent = formatYuan(fee);
  $("clause-new").textContent = formatYuan(fee * 2);
  setPortrait("tease");
  say(line);
  sfx.popup();
  renderBoard();
  const agreed = await waitForPlayer("_clauseResolve", 0, false);
  if (stale(token)) return false;
  game.clause = false;
  const { times, fine } = signClause(game.diff.id, agreed);
  game.flipTimes = times;
  setPortrait("win");
  sayKind(agreed ? "clauseYes" : "clauseNo");
  if (agreed) sfx.click();
  else sfx.reject();
  renderBoard();
  await wait(1100);
  if (stale(token)) return false;
  if (fine) await demand([fine], { force: "soft" });
  return true;
}

/* ---------- 使唤 ---------- */

function maybeTempt() {
  game.marked = null;
  if (Math.random() > game.diff.temptChance) return;
  const cell = chooseTemptCell(game.board, WHITE);
  if (!cell) return;
  game.marked = { r: cell.r, c: cell.c };
  setPortrait("tease");
  sayKind("tempt");
  sfx.invite();
}

/** 她替你下。返回 true 表示这一手已经由她落了。 */
async function maybeOffer(force = false) {
  if (!force && !mayDrop(game.diff.offerChance)) return false;
  if (!hasMove(game.board, WHITE)) return false;
  const token = tick;
  const { id } = game.diff;
  game.offer = true;
  game.lastDrop = game.hostMoves;
  setPortrait("tease");
  const line = pick("offer");
  $("offer-text").textContent = line;
  $("offer-price").textContent = formatYuan(priceOf("offer", id));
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
    await demand([makeLine("refuse", id)]);
    return false;
  }
  const move = chooseHelpfulMove(game.board, WHITE);
  if (move) playStone(move, WHITE);
  game.playerMoves += 1;
  game.proxyAccepted = true;
  game.followStreak = 0;
  game.marked = null;
  setPortrait("win");
  sayKind("offerYes");
  renderBoard();
  await wait(800);
  if (stale(token)) return false;
  await demand([makeLine("offer", id)], { force: "soft" });
  return true;
}

/** 你挑中好位置，她叫你换一格。 */
async function maybeRedirect(r, c) {
  const keep = { r, c, followed: false, refused: false };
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
  $("redirect-cell").textContent = `第 ${advice.r + 1} 行第 ${advice.c + 1} 列`;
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
    return { ...keep, refused: true, talked: true };
  }
  setPortrait("win");
  sayKind("redirectFollow");
  return { r: advice.r, c: advice.c, followed: true, refused: false, talked: true };
}

/* ---------- 回合 ---------- */

const isCorner = ({ r, c }) => (r === 0 || r === SIZE - 1) && (c === 0 || c === SIZE - 1);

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
  const fee = flipFee(game.diff.id, played.flips.length, game.flipTimes);
  const corner = isCorner(move);
  if (corner) {
    setPortrait("win");
    sayKind("hostCorner");
  } else if (fee) {
    setPortrait("win");
    sayKind("bigFlip");
  } else {
    setPortrait("idle");
    const { black, white } = countStones(game.board);
    if (white - black >= 8) chatter("hostBehind");
    else if (black + white >= 48) chatter("hostLate");
    else chatter("hostMove");
  }
  renderBoard();
  await wait(corner || fee ? 900 : 420);
  if (stale(token)) return;
  if (isGameOver(game.board)) {
    if (fee) hang(game.pending, [makeLine("flip", game.diff.id, { amount: fee })]);
    if (corner) hang(game.pending, [makeLine("corner", game.diff.id)]);
    endGame();
    return;
  }
  if (corner) await askQuote("corner");
  if (stale(token)) return;
  if (fee) await demand([makeLine("flip", game.diff.id, { amount: fee })], { force: played.flips.length > BIG_FLIP && "soft" });
  if (stale(token)) return;
  maybeCurtain();
  const cheated = await maybeCheat();
  if (stale(token) || game.over) return;
  if (cheated) {
    await wait(500);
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

  // 安静太久，她自己来要一张。
  if (hasRoom() && game.hostMoves - game.lastAsk >= QUIET_LIMIT) {
    await demand([makeLine("time", game.diff.id)], { force: true });
    if (stale(token)) return;
  }

  // 一手最多一个压迫事件。没挣开就直接轮到她。
  const tapped = await maybeTap();
  if (stale(token)) return;
  if (tapped === "held") {
    await hostTurn();
    return;
  }
  let pressed = Boolean(tapped);
  for (const event of [maybeClause, maybePool, maybePress]) {
    if (pressed) break;
    pressed = await event();
    if (stale(token)) return;
  }
  if (await handOver(token)) return;
  if (stale(token)) return;

  game.marked = null;
  if (!pressed) {
    const taken = await maybeOffer();
    if (stale(token)) return;
    if (taken) {
      await hostTurn();
      return;
    }
    if (!maybePopup()) maybeTempt();
  }

  game.busy = false;
  ui.turnHint.textContent = HINT.yours;
  if (!game.marked) chatter("idle");
  renderBoard();
}

/** 落子，顺便判断是听了她的，还是没听。返回 null 表示这一格下不了。 */
function commitPlayerMove(choice) {
  const { r, c, talked = false } = choice;
  const onMark = Boolean(game.marked && game.marked.r === r && game.marked.c === c);
  const followed = choice.followed || onMark;
  const refused = !followed && (choice.refused || Boolean(game.marked));
  game.busy = true;
  if (!playStone({ r, c }, WHITE)) {
    game.busy = false;
    return null;
  }
  game.playerMoves += 1;
  game.marked = null;
  game.followStreak = followed ? game.followStreak + 1 : 0;
  if (followed) setPortrait("tease");
  if (talked) {
    // 刚刚已经为这一手说过话了。
  } else if (followed) {
    sayKind("follow");
  } else if (refused) {
    sayKind("resist");
  } else if (isCorner(choice)) {
    setPortrait("caught");
    sayKind("playerCorner");
  } else {
    const { black, white } = countStones(game.board);
    chatter(white > black ? "playerGood" : "playerBad");
  }
  ui.turnHint.textContent = HINT.thinking;
  renderBoard();
  return { followed, refused };
}

async function onCell(r, c) {
  if (!game || game.busy || game.over || game.cheat || game.turn !== WHITE || blocking()) return;
  if (game.curtain && c >= game.curtain.from && c <= game.curtain.to) return;
  if (!applyMove(game.board, r, c, WHITE)) return;
  const token = tick;
  const choice = await maybeRedirect(r, c);
  if (choice.aborted || stale(token) || game.over) return;
  const move = commitPlayerMove(choice);
  if (!move) {
    renderBoard();
    return;
  }
  await wait(choice.talked || move.followed || move.refused ? 800 : 380);
  if (stale(token)) return;
  if (isGameOver(game.board)) {
    if (move.followed) hang(game.pending, [makeLine("follow", game.diff.id)]);
    endGame();
    return;
  }
  if (move.followed) await askQuote("follow");
  else if (move.refused) await demand([makeLine("refuse", game.diff.id)]);
  if (stale(token)) return;
  await hostTurn();
}

/* ---------- 清算与开局 ---------- */

async function endGame() {
  if (!game || game.over) return;
  const token = tick;
  game.over = true;
  game.busy = true;
  game.marked = null;
  game.curtain = null;
  game.popup = false;
  hideEvents();
  renderBoard();
  const { black, white } = countStones(game.board);
  const won = white > black;
  const drawn = white === black;
  setPortrait(won ? "caught" : "win");
  await sleep(700);
  if (stale(token)) return;

  const last = finalLine({
    hostStones: black,
    playerStones: white,
    difficulty: game.diff.id,
    proxy: game.proxyAccepted,
  });
  const line = pick(won ? "slipFinalWin" : drawn ? "slipFinalDraw" : "slipFinalLose");
  if (!(await demand([last], { force: true, line })) || stale(token)) return;
  await sleep(500);
  if (stale(token)) return;
  showClearing({ black, white, won, drawn });
}

function showClearing({ black, white, won, drawn }) {
  const { account, diff } = game;
  const bill = buildClearing(account);
  const now = new Date();
  const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const outcome = won ? "你赢了" : drawn ? "平局" : "你输了";
  $("result-title").textContent = `${outcome} · 你 ${white} : ${black} 她`;
  $("result-line").textContent = pick(won ? "win" : drawn ? "draw" : "lose");
  $("result-portrait").src = PORTRAIT[won && !bill.empty ? "idle" : "win"];
  $("clear-meta").textContent =
    `${now.getMonth() + 1}月${now.getDate()}日 ${time}　第 ${store.round} 局　${diff.name} 底注 ${STAKES[diff.id].label}`;
  $("clear-open").textContent = formatYuan(bill.opening);
  $("clear-close-label").textContent = bill.overdrawn ? "透支额" : "最终余额";
  $("clear-drained").textContent = `${bill.drained}%`;
  $("clear-confirms").textContent = `${bill.confirms} 次`;
  $("clear-yields").textContent = `${bill.yields} 次`;
  $("clear-rows").replaceChildren(...bill.rows.map((row) => billRow(row)));
  $("clear-fill").style.width = "100%";
  $("drained").hidden = !bill.empty;
  $("drained-note").textContent = pick("drained");
  ui.result.classList.toggle("empty", bill.empty);
  store.round += 1;
  renderTop();
  show(ui.result);
  sfx.finale(bill.empty);
  rollTo($("clear-close"), bill.closing, { from: bill.opening, ms: 1100 });
  const left = accountState(account).percent;
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      $("clear-fill").style.width = `${left}%`;
    }),
  );
}

async function beginMatch(diffId, again = false) {
  cancelPending();
  tick += 1;
  const token = tick;
  game = freshGame(diffId);
  lineHoldUntil = 0;
  show(ui.play);
  buildBoard();
  setPortrait("idle");
  renderAccount();
  sayKind(again ? "restart" : "greet");
  ui.turnHint.textContent = HINT.first;
  renderBoard();
  await wait(1100);
  if (stale(token)) return;
  await demand([makeLine("entry", game.diff.id)], { force: true, line: pick("slipFirst") });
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
  $("howto-list").replaceChildren(
    ...HOWTO.map(([title, text]) => {
      const row = document.createElement("li");
      const head = document.createElement("b");
      head.textContent = title;
      row.append(head, text);
      return row;
    }),
  );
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
  if (game.special) resolveIf("_specialResolve", "stop");
  else if (game.offer) resolveIf("_offerResolve", false);
  else if (game.redirect) resolveIf("_redirectResolve", false);
  else if (game.clause) resolveIf("_clauseResolve", false);
  else if (game.marked && !game.busy && game.turn === WHITE) {
    game.marked = null;
    game.followStreak = 0;
    setPortrait("tease");
    sayKind("resist");
    sfx.click();
    // 先挂账，不打断玩家这一手。
    hang(game.pending, [makeLine("refuse", game.diff.id)]);
    renderAccount();
    renderBoard();
  }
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
    if (game && game.busy) game.skipWait = true;
  });
  const again = () => beginMatch(game ? game.diff.id : "normal", true);
  ui.restartBtn.addEventListener("click", again);
  on("btn-again", again);
  on("btn-quit", goTitle);
  on("btn-title", goTitle);

  ui.slipBtn.addEventListener("click", () => resolveIf("_slipResolve", true));
  ui.quoteBtn.addEventListener("click", () => {
    if (game && game.quote && quoteAmount(game.quote)) resolveIf("_quoteResolve", true);
  });
  // 安全出口：不签，直接走，一分不扣。
  on("btn-slip-exit", goTitle);
  on("btn-quote-exit", goTitle);

  on("btn-popup-pay", () => answerPopup(true));
  on("btn-popup-close", () => answerPopup(false));
  on("btn-tap", () => game && game._tapHit && game._tapHit());
  on("btn-tap-yield", () => resolveIf("_tapResolve", "yield"));
  on("btn-pool-stop", () => game && game._poolHit && game._poolHit());
  on("btn-pool-yield", () => resolveIf("_poolResolve", "yield"));
  on("btn-stop", () => resolveIf("_specialResolve", "stop"));
  on("btn-special-yield", () => resolveIf("_specialResolve", "yield"));
  on("btn-clause-yes", () => resolveIf("_clauseResolve", true));
  on("btn-clause-no", () => resolveIf("_clauseResolve", false));
  on("btn-offer-yes", () => resolveIf("_offerResolve", true));
  on("btn-offer-no", () => resolveIf("_offerResolve", false));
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
  const run = (event) => {
    game.turn = WHITE;
    game.busy = true;
    game.marked = null;
    return settle(event());
  };
  return {
    get game() {
      return game;
    },
    start: beginMatch,
    /** 只留强制触发的事件，方便单独看某一个。 */
    calm(on = true) {
      calm = on;
    },
    click: onCell,
    forceCheat(fake = false) {
      const cell = stealStone(game.board, WHITE);
      return cell ? settle(openCheatWindow(cell, fake)) : null;
    },
    forcePress: () => run(() => maybePress(true)),
    forceOffer: () => run(() => maybeOffer(true)),
    forceTap: () => run(() => maybeTap(true)),
    forcePool: () => run(() => maybePool(true)),
    forceClause: () => run(() => maybeClause(true)),
    forceQuote: (kind = "follow") => run(() => askQuote(kind, true)),
    forceSlip: (kind = "steal") => run(() => demand([makeLine(kind, game.diff.id)], { force: true })),
    forceCurtain: () => maybeCurtain(true),
    forcePopup: () => maybePopup(true),
    forceEnd: endGame,
    setBalance(value) {
      game.account.balance = value;
      game.account.paid = game.account.opening - value;
      renderAccount();
    },
    snapshot() {
      if (!game) return null;
      const { black, white } = countStones(game.board);
      const { opening, balance, paid, confirms, yields } = game.account;
      return {
        black,
        white,
        turn: game.turn,
        busy: game.busy,
        over: game.over,
        hostMoves: game.hostMoves,
        account: { opening, balance, paid, confirms, yields, entries: game.account.entries.length },
        pending: sumLines(game.pending),
        flipTimes: game.flipTimes,
        cheat: game.cheat,
        marked: game.marked,
        popup: game.popup,
        special: game.special,
        offer: game.offer,
        tap: game.tap,
        pool: game.pool,
        clause: game.clause,
        slip: game.slip && sumLines(game.slip),
        quote: game.quote,
        redirect: game.redirect,
        curtain: game.curtain,
        skipNextPlayer: game.skipNextPlayer,
        portrait: game.portrait,
        line: game.line,
        board: cloneBoard(game.board),
      };
    },
    legal: () => (game ? legalMoves(game.board, WHITE) : []),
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
