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
  keyStone,
  seizeMany,
  stealStone,
} from "./ai.js";
import * as gomoku from "./gomoku.js";
import { createAudio } from "./audio.js";
import { createEconomy } from "./economy.js";
import { createApi, autoSync } from "./api.js";
import { createHub } from "./hub.js";
import {
  BIG_FLIP,
  FLIP_FEE,
  REIMBURSE,
  STAKES,
  accountState,
  allInAmount,
  answerQuote,
  buildClearing,
  canConfirm,
  confirmLabel,
  createDeck,
  finalLine,
  flipFee,
  formatYuan,
  groupEntries,
  makeLine,
  makePledge,
  makeQuote,
  markDeath,
  migrateTotal,
  nearBottom,
  nightKey,
  openAccount,
  openingLines,
  pay,
  poolAmount,
  poolBurst,
  priceOf,
  quoteAmount,
  rankFor,
  rateOf,
  refuseMarkup,
  refusePenalty,
  reimburseLine,
  shouldAsk,
  slipRoom,
  poolGap,
  poolRate,
  squeezeOf,
  markWarning,
  hang,
  lengthRate,
  signClause,
  spoken,
  sumLines,
  typeInto,
} from "./bill.js";
import { LINES, fill, howtoFor, pick as pickLine } from "./dialogue.js";
import { reach, readBoard } from "./gate.js";
import {
  CALL_SECONDS,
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
} from "./hooks.js";
import {
  SPRITES,
  billRow,
  createFlash,
  createStage,
  createTilt,
  createTypewriter,
  preload,
  replay,
  rollTo,
} from "./stage.js";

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

/** 两种玩法：标题页的说法和棋盘大小。 */
const MODES = {
  gomoku: {
    size: gomoku.SIZE,
    rule: "先连成五颗的赢。她先手，规矩也是她的。",
    title: "坐。想连五颗？先看看你的余额够不够。",
  },
  othello: {
    size: SIZE,
    rule: "夹住就翻面，下满比子多。她翻一颗，你付一颗。",
    title: "你的白子，我看上哪颗就翻哪颗。带够钱再坐。",
  },
};

/** 报价单打开这么快就点了最贵的，算秒点。 */
const QUICK_MS = 2000;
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
  first: $("first"),
  allin: $("allin"),
  exitKey: $("exit-key"),
  call: $("call"),
  callBtn: $("btn-call-pay"),
  quitBtn: $("btn-quit"),
  flash: $("flash"),
  flashBtn: $("btn-flash"),
  giftBtn: $("btn-gift"),
  modeBtns: [...document.querySelectorAll(".mode")],
};

let pageMode = null;
const store = {
  /** 本页选定的模式只认本页，另开一个标签页切换不会串过来。 */
  get mode() {
    pageMode ??= localStorage.getItem("jy-mode") === "othello" ? "othello" : "gomoku";
    return pageMode;
  },
  set mode(value) {
    pageMode = value;
    localStorage.setItem("jy-mode", value);
  },
  /** 旧账本的数字大二十倍，头一次打开时折成现在的尺度，只折一次。 */
  migrate() {
    if (localStorage.getItem("jy-ledger") === "2") return;
    const night = this.night;
    if (this.tribute) this.tribute = migrateTotal(this.tribute);
    if (night) this.night = migrateTotal(night);
    localStorage.setItem("jy-ledger", "2");
  },
  /** 开过几局。中途跑掉的也算，回来要被戳穿。 */
  get visits() {
    return Number(localStorage.getItem("jy-visits") || 0);
  },
  set visits(value) {
    localStorage.setItem("jy-visits", String(value));
  },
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

/** 全站共用的钱包。老玩家已经交出去的总数照样认。 */
store.migrate();
const economy = createEconomy({ storage: localStorage, seedTotal: store.tribute });
const api = createApi({ economy, storage: localStorage });
autoSync(api, economy);

/** 三处立绘各有一套叠图，只有露面的那一套在眨眼、说话。 */
preload(Object.values(SPRITES).flatMap((set) => Object.values(set)));
const stages = {
  hub: createStage($("hub-art"), ["idle"]),
  title: createStage($("title-art"), ["idle"]),
  play: createStage(ui.portrait, ["idle", "tease", "caught", "win"]),
  result: createStage($("result-art"), ["win", "idle"]),
};
let onStage = null;
const tilt = createTilt(() => onStage);
const typewriter = createTypewriter($("line"), $("line-live"), (on) => stages.play.voice(on));
const titleWriter = createTypewriter($("title-line"), $("title-live"), (on) => stages.title.voice(on));

/** 大厅和它的六个房间。棋局还在原来的页面里。 */
const hub = createHub({
  economy,
  api,
  sfx,
  returning: () => isReturning(store.visits),
  show,
  chess(mode) {
    store.mode = mode;
    goTitle();
  },
  voice: (on) => stages.hub.voice(on),
});

let game = null;
/** 上一局是不是输的：回头再坐下，她要拿这个说事。 */
let lastLost = false;
/** 她要报的账洗成一副牌，一轮里不重样。 */
const reimburse = createDeck(REIMBURSE);

/** 她开口前先看一眼真实的棋盘，没有的局面不许说。 */
const boardFacts = () =>
  game && readBoard(game.mode, game.board, { last: game.lastPlay, broken: game.broken, lastLost });
const pick = (kind) => pickLine(kind, Math.random, boardFacts());
let tick = 0;
/** 只给 ?debug=1 用：关掉随机事件。 */
let calm = false;
let aiWorker = null;
let aiSeq = 0;
let lineHoldUntil = 0;

/* ---------- 画面与台词 ---------- */

function show(screen) {
  for (const el of [ui.gate, ui.leave, $("hub"), $("room"), ui.title, ui.play, ui.result]) {
    el.hidden = el !== screen;
  }
  onStage = screen === $("hub") ? stages.hub : screen === ui.title ? stages.title : screen === ui.play ? stages.play : screen === ui.result ? stages.result : null;
  Object.values(stages).forEach((stage) => (stage === onStage ? stage.start() : stage.stop()));
  tilt.paint();
  window.scrollTo(0, 0);
}

/** 换姿势走暗场硬切，两张脸从不同时露面；被抓时整块画面震一下。 */
function setPortrait(kind) {
  if (stages.play.set(kind)) replay(ui.portrait, "push");
  ui.portrait.dataset.mood = kind;
  ui.portrait.setAttribute("aria-label", `绛夜，${MOOD[kind] || MOOD.idle}`);
  if (kind === "caught") replay(ui.hostZone, "shake");
  if (game) game.portrait = kind;
}

function say(line) {
  typewriter.say(line);
  replay(ui.speech, "fresh");
  // 说完再留一口气，闲聊不能抢。
  lineHoldUntil = Date.now() + 500 + line.length * 60;
  if (game) game.line = line;
}

/** 钱交得越多，她话越短；两种棋各有各的说法，没有的用通用的。 */
function lineFor(kind) {
  if (!game) return pick(kind);
  const cold = `${kind}Cold`;
  if (LINES[cold] && accountState(game.account).chill >= 2) return pick(cold);
  const own = `${kind}${game.mode === "gomoku" ? "Gmk" : "Oth"}`;
  return pick(LINES[own] ? own : kind);
}

function sayKind(kind, vars) {
  const line = lineFor(kind);
  say(vars ? fill(line, vars) : line);
}

/** 可有可无的话：上一句还没落地就不说；账户见底之后，她大多懒得开口。 */
function chatter(kind) {
  if (Date.now() < lineHoldUntil) return;
  if (game && accountState(game.account).empty && Math.random() < 0.5) return;
  sayKind(kind);
}

/** 轮到你走的时候她搭一句。钱包刚掉进下一段，先说那一段的第一句。 */
function remark() {
  if (Date.now() < lineHoldUntil) return;
  const slope = slopeOf(game.account);
  if (game.slope !== slope) {
    game.slope = slope;
    say(LINES[slope][0]);
    return;
  }
  chatter(Math.random() < 0.18 ? slope : "idle");
}

/* ---------- 突脸 ---------- */

/** 一张脸占满画面。它在的时候，别的字全部让开；到点自己退，锁定的要点一下。 */
const flash = createFlash({
  enter({ name, art, pool, shot, lock, heavy }) {
    $("flash-line").textContent = pick(pool).replace(/。(?=.)/, "。\n");
    ui.flash.dataset.art = art;
    // 同一张底图也分远近：眼神、指尖、俯视，各有各的镜头。
    ui.flash.dataset.shot = shot;
    ui.flash.dataset.name = name;
    ui.flash.classList.toggle("lock", Boolean(lock));
    ui.flashBtn.hidden = !lock;
    ui.flash.hidden = false;
    document.body.classList.add("flashing");
    replay(ui.flash, "hit");
    replay(document.body, heavy ? "quake" : "jolt");
    sfx.slam(Boolean(heavy));
    if (lock) ui.flashBtn.focus({ preventScroll: true });
  },
  leave() {
    ui.flash.hidden = true;
    ui.flash.classList.remove("hit", "lock");
    document.body.classList.remove("flashing", "quake", "jolt");
  },
});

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
    ui.first,
    ui.allin,
    ui.exitKey,
    ui.call,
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
  flash.clear();
  hidePush();
  for (const key of ["_cheatResolve", "_popupResolve", "_offerResolve", "_specialResolve", "_tapResolve"]) {
    resolveIf(key);
  }
  for (const key of ["_poolResolve", "_clauseResolve", "_redirectResolve", "_slipResolve", "_quoteResolve"]) {
    resolveIf(key);
  }
  for (const key of ["_firstResolve", "_allinResolve", "_keyResolve", "_callResolve"]) {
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

function freshGame(diffId, mode = store.mode) {
  const diff = DIFFICULTIES[diffId] || DIFFICULTIES.normal;
  return {
    mode,
    size: MODES[mode].size,
    /** 她收了先手钱，这局你先下。 */
    boughtFirst: false,
    /** 押上生活费以后变成 2，后面每一笔都翻倍。 */
    stakeTimes: 1,
    allinDue: false,
    allinSeen: false,
    warned: false,
    emptied: false,
    smears: 0,
    doubles: 0,
    dead: null,
    deadAt: -99,
    giftAt: -99,
    winCells: [],
    ending: false,
    first: false,
    allin: false,
    /** 退出键在谁手里：held 你手里，asked 她来要了，given 交了，kept 没敢交。 */
    exitKey: "held",
    call: null,
    callSeen: false,
    slope: "",
    quoteAt: 0,
    pledge: null,
    diff,
    account: openAccount(diff.id),
    pending: [],
    lastAsk: 0,
    flipTimes: 1,
    clauseSeen: false,
    afterCheat: null,
    board: mode === "gomoku" ? gomoku.createBoard() : createBoard(),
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
    /** 最近一手的来历，给台词门控用。 */
    lastPlay: null,
    /** 她动手抹子之前，你那条线有几颗。 */
    broken: 0,
    /** 这一局已经手打过几次认账。 */
    typed: 0,
    bill: null,
    popupMarkup: 1,
    poolDouble: false,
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
        game.quote ||
        game.first ||
        game.allin ||
        game.exitKey === "asked" ||
        flash.state === "lock"),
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
  $("btn-sound-hub").textContent = sound;
  if (!game) return;
  const locked = quitAction({ state: game.exitKey, over: game.over }) === "sneer";
  ui.quitBtn.textContent = locked ? "已没收" : "离开";
  ui.quitBtn.classList.toggle("seized", locked);
  const { black, white } = countStones(game.board);
  ui.youCount.textContent = String(white);
  ui.hostCount.textContent = String(black);
  ui.diffLabel.textContent = game.diff.name;
  ui.stakeLabel.textContent = `底注 ${STAKES[game.diff.id].label}${game.stakeTimes > 1 ? " · 已翻倍" : ""}`;
  ui.stakeLabel.classList.toggle("doubled", game.stakeTimes > 1);
  ui.legalToggle.hidden = game.mode === "gomoku";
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
  return ui.board.children[r * game.size + c];
}

function buildBoard() {
  const { mode, size } = game;
  const stars = new Set(mode === "gomoku" ? gomoku.STARS.map(([r, c]) => keyOf(r, c)) : []);
  ui.board.dataset.mode = mode;
  ui.play.dataset.mode = mode;
  ui.board.setAttribute("aria-label", mode === "gomoku" ? "五子棋盘，十一路" : "黑白棋盘，八路");
  ui.board.replaceChildren();
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "cell";
      if (mode === "gomoku") {
        cell.classList.toggle("star", stars.has(keyOf(r, c)));
        cell.classList.toggle("center", r === gomoku.CENTER[0] && c === gomoku.CENTER[1]);
        // 线只画到最外一路，不伸出去。
        cell.style.setProperty("--l", c === 0 ? "50%" : "0%");
        cell.style.setProperty("--r", c === size - 1 ? "50%" : "0%");
        cell.style.setProperty("--t", r === 0 ? "50%" : "0%");
        cell.style.setProperty("--b", r === size - 1 ? "50%" : "0%");
      }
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
  const five = game.mode === "gomoku";
  const legal = new Set(
    !five && game.turn === WHITE && !game.busy ? legalMoves(game.board, WHITE).map((m) => keyOf(m.r, m.c)) : [],
  );
  const flips = game.lastFlips;
  game.lastFlips = [];
  const placed = game.dropped ? game.lastMove : null;
  game.dropped = false;
  const won = new Set(game.winCells.map(([r, c]) => keyOf(r, c)));

  for (let r = 0; r < game.size; r += 1) {
    for (let c = 0; c < game.size; c += 1) {
      const cell = cellEl(r, c);
      const value = game.board[r][c];
      const curtained = game.curtain && c >= game.curtain.from && c <= game.curtain.to;
      const here = keyOf(r, c);
      const canPlay = value === EMPTY && (five ? !locked : legal.has(here));
      const marked = game.marked && game.marked.r === r && game.marked.c === c;
      const dead = value === EMPTY && game.dead && game.dead.r === r && game.dead.c === c;
      const stone = cell.firstElementChild;
      const kind = value === BLACK ? "black" : value === WHITE ? "white" : "empty";

      cell.disabled = Boolean(locked || curtained);
      cell.classList.toggle("curtained", Boolean(curtained));
      cell.classList.toggle("legal", canPlay && !locked);
      cell.classList.toggle("dead", Boolean(dead));
      cell.classList.toggle("win", won.has(here));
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

      cell.children[1].hidden = !(game.showLegal && !five && canPlay && !marked && !dead);
      cell.children[2].hidden = !marked && !dead;
      cell.children[2].textContent = dead ? game.dead.word : "这儿";
      const what = dead ? "死位" : value === BLACK ? "黑子" : value === WHITE ? "白子" : canPlay ? "可以落子" : "空";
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
  ui.first.hidden = !game.first;
  ui.allin.hidden = !game.allin;
  ui.exitKey.hidden = game.exitKey !== "asked";
  ui.call.hidden = !game.call;
  ui.giftBtn.disabled = locked || !canGift();
  // 帘子和任何弹层互斥，不会半遮半露。
  ui.curtainBtn.hidden = !game.curtain || layered;
  ui.curtainBtn.classList.toggle("right", Boolean(game.curtain && game.curtain.from > 0));
  renderTop();
}

/** 把一步棋落到盘上，声音和动画跟着走。 */
function playStone(move, color) {
  let played;
  if (game.mode === "gomoku") {
    const board = gomoku.place(game.board, [move.r, move.c], color);
    played = board && { board, flips: [] };
  } else {
    played = applyMove(game.board, move.r, move.c, color);
  }
  if (!played) return null;
  game.board = played.board;
  game.lastFlips = played.flips;
  game.dropped = true;
  game.lastMove = { r: move.r, c: move.c };
  game.lastPlay = { cell: [move.r, move.c], by: color, flips: played.flips.length };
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

let pushTimer = 0;

function hidePush() {
  clearTimeout(pushTimer);
  $("bank-push").classList.remove("in");
  $("bank-push").hidden = true;
}

/** 手机上每动一笔账，顶栏下展开一条提醒，两秒多自己收。负号和 ¥ 用不断行符粘住。 */
function showPush(text, balance) {
  if (!window.matchMedia("(max-width: 768px)").matches) return;
  $("bank-push-text").textContent = `${text} · 余额\u00a0${formatYuan(balance).replace(/^(\D)(?=¥)/, "$1\u2060")}`;
  $("bank-push").hidden = false;
  replay($("bank-push"), "in");
  sfx.push();
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.([18, 40, 18]);
  clearTimeout(pushTimer);
  pushTimer = setTimeout(hidePush, 2400);
}

/** 棋局里划的钱，余额报的是这一局的额度。 */
function bankPush(lines, amount) {
  const what = lines.length > 1 ? `${lines[0].reason}等 ${lines.length} 笔` : lines[0].reason;
  showPush(`已支出 ${formatYuan(amount)} · ${what}`, game.account.balance);
}

/** 全站只有这一处把交出去的钱记进档案。棋局自己弹提醒，别的房间在这里弹。 */
economy.on((event) => {
  if (event.type === "charge") {
    store.tribute += event.amount;
    store.night += event.amount;
    renderTop();
  }
  if (event.source === "gomoku" || event.source === "othello") return;
  if (event.type === "charge") showPush(`已支出 ${formatYuan(event.amount)} · ${event.reason}`, economy.balance);
  if (event.type === "repay") showPush(`已还款 ${formatYuan(event.amount)}`, economy.balance);
  if (event.type === "credit") showPush(`已入账 ${formatYuan(event.amount)} · ${event.reason}`, economy.balance);
});

/** 记一笔账。押过生活费以后，底价全部翻倍。 */
const charge = (kind, options = {}) =>
  makeLine(kind, game.diff.id, {
    times: game.stakeTimes * lengthRate(kind, game.mode) * squeezeOf(game.diff.id, game.mode),
    ...options,
  });

/** 真正扣钱。只会在玩家按下确认之后被调用。 */
function deduct(lines, yielded = false) {
  const before = rankFor(store.tribute).index;
  const wasOverdrawn = accountState(game.account).overdrawn;
  const amount = pay(game.account, lines, { yielded });
  if (!amount) return 0;
  economy.charge({
    amount,
    reason: lines.length > 1 ? `${lines[0].reason}等 ${lines.length} 笔` : lines[0].reason,
    source: game.mode,
    overdraft: false,
  });
  game.lastAsk = game.hostMoves;
  sfx.confirm();
  sfx.drain(amount);
  renderAccount(amount);
  renderTop();
  bankPush(lines, amount);

  const large = amount >= game.account.opening * 0.15;
  setPortrait(large || accountState(game.account).overdrawn ? "win" : "idle");
  const state = accountState(game.account);
  // 跌破三成、见底，各砸一次脸；一笔就见底的只砸后一张。
  if (state.empty && !game.emptied) {
    game.emptied = true;
    game.warned = true;
    flash.hit("empty");
  } else if (state.warning && !game.warned) {
    game.warned = true;
    flash.hit("warn");
  }
  if (nearBottom(game.account) && !game.allinSeen) game.allinDue = true;

  if (rankFor(store.tribute).index > before) sayKind("rankDown");
  else if (!wasOverdrawn && state.overdrawn) sayKind("overdrawn", { n: spoken(game.account.opening) });
  else if (large && Math.random() < 0.55) sayKind("approve");
  else sayKind("paid", { n: spoken(amount) });
  return amount;
}

/** 现在该不该把单子递过去。soft：重要，但也不能一手接一手地弹。 */
/** 这一阶段还容不容得下一次签字。会逼人签字的事件都先问它。 */
function hasRoom() {
  return game.account.confirms < slipRoom(game.hostMoves, game.diff.id);
}

function mayAsk(force) {
  const { account, hostMoves, lastAsk, pending } = game;
  if (force === true) return true;
  const roomy = hasRoom() && hostMoves - lastAsk >= 2;
  if (force === "soft") return roomy;
  return shouldAsk({ hostMoves, lastAsk, confirms: account.confirms, pending: pending.length, difficulty: game.diff.id });
}

/** 她要你先认的那一句：平时勾一下，要紧的单子得亲手打出来。没认之前，确认按钮是死的。 */
function paintPledge(where, pledge) {
  game.pledge = pledge;
  const typed = Boolean(pledge && pledge.typed);
  if (typed && !pledge.counted) {
    pledge.counted = true;
    game.typed += 1;
  }
  $(`${where}-pledge`).hidden = !pledge || typed;
  $(`${where}-check`).checked = Boolean(pledge && pledge.checked);
  $(`${where}-pledge-text`).textContent = pledge ? pledge.text : "";
  $(`${where}-typed`).hidden = !typed;
  $(`${where}-typed-text`).textContent = typed ? pledge.text : "";
  const input = $(`${where}-type`);
  const value = typed ? pledge.value : "";
  if (input.value !== value) input.value = value;
  input.classList.toggle("ok", typed && pledge.checked);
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
  paintPledge("slip", makePledge(account, lines, { typed: game.typed }));
  ui.slipBtn.disabled = !canConfirm(game.pledge);
}

/** 亲手勾上，按钮才亮。 */
function togglePledge(where, checked) {
  if (!game || !game.pledge) return;
  game.pledge.checked = checked;
  sfx.click();
  paintConfirm(where);
}

function paintConfirm(where) {
  if (where === "slip") ui.slipBtn.disabled = !canConfirm(game.pledge);
  else ui.quoteBtn.disabled = !quoteAmount(game.quote) || !canConfirm(game.pledge);
}

/** 照着打。一字不差，按钮才亮；拼音打到一半不算。 */
function typePledge(where, value) {
  if (!game || !game.pledge || !game.pledge.typed) return;
  const was = game.pledge.checked;
  game.pledge = typeInto(game.pledge, value);
  if (where === "quote" && game.quote) game.quote.pledge = game.pledge;
  if (game.pledge.checked && !was) sfx.click();
  $(`${where}-type`).classList.toggle("ok", game.pledge.checked);
  paintConfirm(where);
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
  // 先让她的脸退干净，再递单子。
  await flash.idle();
  if (stale(token) || game.slip || game.quote) return false;
  // 主动屈服只签按钮上写的那个数，不夹带旧账。
  const bill = yielded ? lines : game.pending;
  if (!bill.length) return false;
  paintSlip(bill, line || lineFor("slip"));
  game.slip = bill;
  sfx.popup();
  renderAccount();
  renderBoard();
  const first = game.pledge?.typed ? $("slip-type") : ui.slipBtn.disabled ? $("slip-check") : ui.slipBtn;
  first.focus({ preventScroll: true });
  const agreed = await waitForPlayer("_slipResolve", 0, false);
  if (stale(token) || !agreed) return false;
  game.slip = null;
  if (!yielded) game.pending = [];
  deduct(bill, yielded);
  renderBoard();
  await sleep(850);
  if (stale(token)) return false;
  await maybeAllIn();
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
  // 一张报价单只认一句，换档不换话，打了一半的字也不会丢。
  if (amount && !quote.pledge) {
    quote.pledge = makePledge(account, [charge(quote.kind || "follow", { amount })], {
      afterReject: quote.refusals > 0,
      bigQuote: ["ruin", "forbid"].includes(quote.kind),
      typed: game.typed,
    });
  }
  const pledge = amount ? quote.pledge : null;
  paintPledge("quote", pledge);
  ui.quoteBtn.disabled = !amount || !canConfirm(pledge);
  ui.quoteBtn.textContent = amount ? confirmLabel(account, amount) : quote.refusals ? "重选一档" : "先选一档";
}

function chooseTier(index) {
  if (!game || !game.quote) return;
  const answer = answerQuote(game.quote, index);
  if (answer === "ignored") return;
  if (answer === "rejected") {
    $("quote-line").textContent = fill(pick("quoteReject"), { n: spoken(game.quote.tiers[index].amount) });
    setPortrait("win");
    sfx.reject();
    flash.hit("reject");
    replay(ui.quote.firstElementChild, "deny");
    game.quoteAt = Date.now();
  } else if (index === 2 && Date.now() - game.quoteAt < QUICK_MS) {
    // 想都不想就点最贵的。
    $("quote-line").textContent = pick("quoteFast");
    setPortrait("win");
    sfx.click();
  } else {
    sfx.click();
  }
  paintQuote();
}

/** 让玩家自己报价。最低一档一定被打回。弹得太密就退成普通挂账。 */
async function askQuote(kind, force = false) {
  if (!game) return false;
  if (game.slip || game.quote || (!force && !mayAsk("soft"))) {
    return demand([charge(kind)]);
  }
  const token = tick;
  await flash.idle();
  if (stale(token) || game.slip || game.quote) return false;
  game.pledge = null;
  game.quote = makeQuote(kind, game.diff.id);
  if (game.stakeTimes > 1) game.quote.tiers.forEach((tier) => (tier.amount *= game.stakeTimes));
  $("quote-line").textContent = pick("quote");
  game.quoteAt = Date.now();
  setPortrait("tease");
  paintQuote();
  sfx.popup();
  renderBoard();
  const agreed = await waitForPlayer("_quoteResolve", 0, false);
  if (stale(token) || !agreed) return false;
  const amount = quoteAmount(game.quote);
  game.quote = null;
  deduct([charge(kind, { amount })]);
  renderBoard();
  await sleep(850);
  if (stale(token)) return false;
  await maybeAllIn();
  return !stale(token);
}

/* ---------- 送死 ---------- */

/** 余额头一回见底：认怂，或者把剩下的全押上，后面每一笔都翻倍。 */
async function maybeAllIn(force = false) {
  if (!game || game.ending || game.over) return;
  if (!force && (!game.allinDue || game.allinSeen)) return;
  const token = tick;
  game.allinDue = false;
  game.allinSeen = true;
  await flash.idle();
  if (stale(token)) return;
  const amount = allInAmount(game.account, game.diff.id);
  $("allin-text").textContent = pick("allin");
  $("allin-note").textContent = `押上就划走 ${formatYuan(amount)}，后面每一笔都翻倍。`;
  game.allin = true;
  setPortrait("win");
  sfx.popup();
  renderBoard();
  const yes = await waitForPlayer("_allinResolve", 0, false);
  if (stale(token)) return;
  game.allin = false;
  if (yes) {
    // 这一笔本来就是清空，脸只出一张。
    game.emptied = true;
    game.warned = true;
    markDeath(game.account);
    deduct([charge("allin", { amount })]);
    game.stakeTimes = 2;
    flash.hit("allin");
    sayKind("allinYes");
    setPortrait("win");
  } else {
    flash.hit("coward");
    sayKind("allinNo");
    setPortrait("tease");
  }
  renderAccount();
  renderTop();
  renderBoard();
  await flash.idle();
  if (!stale(token)) await wait(900);
}

/* ---------- 退出键 ---------- */

/** 中盘来要一次退出键。交了，顶栏的「离开」就归她；最上面的「紧急离席」永远能用。 */
async function maybeExitKey(force = false) {
  if (!game || game.ending || game.over) return false;
  if (!force && !keyDue({ mode: game.mode, hostMoves: game.hostMoves, state: game.exitKey })) return false;
  const token = tick;
  await flash.idle();
  if (stale(token)) return false;
  game.exitKey = "asked";
  $("key-text").textContent = pick("keyAsk");
  setPortrait("tease");
  sfx.popup();
  renderBoard();
  $("btn-key-no").focus({ preventScroll: true });
  const yes = await waitForPlayer("_keyResolve", 0, false);
  if (stale(token)) return false;
  game.exitKey = answerKey(game.exitKey, yes);
  if (yes) {
    flash.hit("key");
    sayKind("keyGiven");
    setPortrait("win");
  } else {
    flash.hit("coward");
    sayKind("keyKept");
    setPortrait("tease");
    await demand([charge("coward")]);
    if (stale(token)) return false;
  }
  renderAccount();
  renderTop();
  renderBoard();
  await flash.idle();
  if (!stale(token)) await wait(900);
  return true;
}

/** 顶栏的「离开」。键交出去了，点了也只有一句话。 */
function askQuit() {
  if (!game || quitAction({ state: game.exitKey, over: game.over }) === "leave") {
    goTitle();
    return;
  }
  setPortrait("tease");
  sfx.miss();
  sayKind("keySneer");
  replay(ui.quitBtn, "refused");
}

/* ---------- 十秒来电 ---------- */

function paintCall(call) {
  const left = callLeft(call);
  $("call-text").textContent = `绛夜 · 语音来电中 · ${CALL_SECONDS} 秒内交出 ${formatYuan(call.amount)}`;
  $("call-left").textContent = String(left);
  $("call-note").textContent = `不接，变 ${formatYuan(call.missed)}`;
  ui.call.classList.toggle("late", left <= 3);
  ui.callBtn.disabled = Boolean(call.paying);
}

/** 走字。单子一打开就停，付完或者数到零才算完。 */
function runCall(call) {
  const token = tick;
  let last = Date.now();
  let shown = callLeft(call);
  const loop = () => {
    if (token !== tick || !game || game.call !== call) return;
    const now = Date.now();
    const state = tickCall(call, now - last, call.paying || blocking());
    last = now;
    const left = callLeft(call);
    if (left !== shown) {
      shown = left;
      paintCall(call);
      if (left > 0) sfx.callTick(left);
    }
    if (state === "missed") {
      resolveIf("_callResolve", false);
      return;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

/** 中后盘她突然打过来，一局一次。接了就签一张单；不接，翻倍，再记一次拉黑警告。 */
async function maybeCall(force = false) {
  if (!game || game.ending || game.over || game.call) return false;
  if (!force && !callDue({ mode: game.mode, hostMoves: game.hostMoves, seen: game.callSeen })) return false;
  const token = tick;
  game.callSeen = true;
  await flash.idle();
  if (stale(token)) return false;
  const call = createCall(charge("call").amount);
  game.call = call;
  setPortrait("tease");
  sayKind("call");
  sfx.callTick(CALL_SECONDS);
  paintCall(call);
  renderBoard();
  runCall(call);
  const taken = await waitForPlayer("_callResolve", 0, false);
  if (stale(token)) return false;
  if (taken) {
    call.paying = true;
    paintCall(call);
    await demand([charge("call", { amount: call.amount })], { force: true, yielded: true, line: pick("callSlip") });
    if (stale(token)) return false;
    takeCall(call);
    game.call = null;
    sayKind("callPaid");
    setPortrait("win");
    renderBoard();
    await wait(900);
    return !stale(token);
  }
  game.call = null;
  markWarning(game.account);
  flash.hit("call");
  setPortrait("win");
  sayKind("callMiss");
  renderAccount();
  renderBoard();
  await demand([charge("callMiss", { amount: call.missed })], { force: true, line: LINES.callMiss[0] });
  return !stale(token);
}

const GIFT_GAP = 3;

/** 手里得有子可送，刚送过的先歇几手。 */
function canGift() {
  if (!game || game.over || game.dead || game.playerMoves - game.giftAt < GIFT_GAP) return false;
  return game.board.some((row) => row.includes(WHITE));
}

/** 主动送她一子：挑你最要紧的那颗，当面染黑。 */
async function giveStone() {
  if (!game || game.busy || game.cheat || blocking() || !canGift()) return;
  const token = tick;
  const five = game.mode === "gomoku";
  const found = five ? gomoku.keyStone(game.board, WHITE) : keyStone(game.board, WHITE);
  if (!found) return;
  const [r, c] = five ? found : [found.r, found.c];
  game.busy = true;
  game.giftAt = game.playerMoves;
  game.marked = null;
  stain(r, c, BLACK);
  setPortrait("tease");
  markDeath(game.account);
  flash.hit("gift");
  sayKind("gift");
  renderTop();
  renderBoard();
  await wait(900);
  if (stale(token)) return;
  await demand([charge("gift")], { force: true, line: pick("gift") });
  if (stale(token) || (await settled())) return;
  // 送完还是你走；要是送得连一步都不剩，就按规矩换手。
  if (!five && !legalMoves(game.board, WHITE).length) {
    await playerTurn();
    return;
  }
  game.busy = false;
  renderBoard();
}

/** 当面改一颗子：染黑，或者直接拿走。 */
function stain(r, c, to) {
  game.board = game.board.map((row) => row.slice());
  game.board[r][c] = to;
  game.lastFlips = to === EMPTY ? [] : [[r, c]];
  game.lastMove = null;
  game.lastPlay = null;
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
  const { r, c, fake, back = WHITE } = game.cheat;
  game.cheat = null;
  game.stolen = null;
  game.busy = true;
  if (objected && fake) {
    game.skipNextPlayer = true;
    setPortrait("tease");
    flash.hit("fake");
    sayKind("fakeCatch");
    sfx.miss();
    game.afterCheat = "fake";
  } else if (objected) {
    stain(r, c, back);
    setPortrait("caught");
    sayKind("caught");
    sfx.snap();
  } else if (!fake) {
    setPortrait("win");
    flash.hit("steal");
    sayKind("cheatSuccess", { n: charge("steal").amount });
    game.afterCheat = "steal";
  }
  renderBoard();
}

async function maybeCheat() {
  if (!game || calm) return false;
  const whites = [];
  game.board.forEach((row, r) => row.forEach((value, c) => value === WHITE && whites.push({ r, c })));
  // 桌上不到三颗就先不偷：开局一手把人清台，那不叫拉扯。
  if (whites.length < 3) return false;

  let trigger = false;
  if (game.diff.stealChance > 0) {
    trigger = Math.random() < game.diff.stealChance;
  } else if (game.hostMoves > 0 && game.hostMoves % game.diff.cheatEvery === 0) {
    trigger = Math.random() < game.diff.cheatChance;
  }
  if (!trigger) return false;
  let cell;
  if (game.mode === "gomoku") {
    // 只挑换了也不会当场连成五颗的，偷子不能直接偷出胜负。
    const last = game.lastMove ? [game.lastMove.r, game.lastMove.c] : null;
    const found = gomoku.quietSwap(game.board, WHITE, last);
    if (!found) return false;
    cell = { r: found[0], c: found[1] };
  } else {
    cell = stealStone(game.board, WHITE) || whites[0];
  }
  const fake = Math.random() < game.diff.fakeShake;
  await openCheatWindow(cell, fake);
  return true;
}

async function openCheatWindow(cell, fake, back = WHITE) {
  const token = tick;
  if (!fake) stain(cell.r, cell.c, BLACK);
  game.curtain = null;
  game.stolen = { r: cell.r, c: cell.c };
  game.cheat = { r: cell.r, c: cell.c, fake, back };
  game.afterCheat = null;
  game.turn = WHITE;
  game.busy = false;
  setPortrait("tease");
  sayKind(back === EMPTY ? "swap" : "cheatStart");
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
  else await demand([charge("steal")], { force: "soft" });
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
  const times = game.stakeTimes * lengthRate("cart", game.mode) * squeezeOf(game.diff.id, game.mode);
  game.bill = reimburseLine(reimburse(), game.diff.id, times * game.popupMarkup);
  $("popup-title").textContent = game.bill.reason;
  $("popup-text").textContent = pick(game.popupMarkup > 1 ? "cartUp" : "cart");
  $("btn-popup-pay").textContent = `代付 ${formatYuan(game.bill.amount)}`;
  chatter("popup");
  sfx.popup();
  renderBoard();
  return true;
}

async function answerPopup(payIt) {
  if (!game || !game.popup) return;
  const token = tick;
  game.popup = false;
  const { bill } = game;
  game.bill = null;
  if (!payIt) {
    await refuseBill(token);
    return;
  }
  game.popupMarkup = 1;
  await demand([bill], { force: true });
  if (!stale(token)) renderBoard();
}

/** 拒付没有白拒的：抹掉你最要紧的一颗，或者当场挂违约金；下一张还得涨价。 */
async function refuseBill(token) {
  game.popupMarkup = refuseMarkup();
  setPortrait("tease");
  const spot = refuseSpot();
  if (!spot || refusePenalty({ stones: countStones(game.board).white }) === "fee") {
    flash.hit("refuse");
    sayKind("popupFee");
    renderBoard();
    await demand([charge("dodge")], { force: true });
    if (!stale(token)) renderBoard();
    return;
  }
  // 轮到你走的时候才需要重新看局面；偷子窗口里由 resolveCheat 收尾。
  const mine = !game.cheat;
  if (mine) game.busy = true;
  const [r, c] = spot;
  if (game.mode === "gomoku") {
    game.broken = reach(game.board, WHITE);
    // 染黑要是正好替她连成五，就改成抹掉。
    const black = gomoku.smear(game.board, spot, BLACK);
    stain(r, c, gomoku.winLine(black, spot) ? EMPTY : BLACK);
  } else {
    stain(r, c, BLACK);
  }
  sfx.flips(1, true);
  flash.hit("refuse");
  sayKind("popupClose");
  renderTop();
  renderBoard();
  if (!mine) return;
  await wait(900);
  if (stale(token) || (await handOver(token)) || stale(token)) return;
  game.busy = false;
  renderBoard();
}

/** 你最要紧的那颗白子；正被她按着的那格不算。 */
function refuseSpot() {
  const board = cloneBoard(game.board);
  if (game.cheat) board[game.cheat.r][game.cheat.c] = EMPTY;
  if (!board.some((row) => row.includes(WHITE))) return null;
  if (game.mode === "gomoku") return gomoku.keyStone(board, WHITE);
  const found = keyStone(board, WHITE);
  return found && [found.r, found.c];
}

function maybeCurtain(force = false) {
  if (!game || game.popup) return;
  if (!force && Math.random() >= game.diff.curtainChance) return;
  const half = Math.floor(game.size / 2);
  const curtain = Math.random() < 0.5 ? { from: 0, to: half - 1 } : { from: game.size - half, to: game.size - 1 };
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

/** 两种棋各有各的脑子；五子棋给出来的是 [r, c]，在这里统一。 */
function pickMove(mode, board, color, options) {
  if (mode !== "gomoku") return chooseMove(board, color, options);
  return asMove(gomoku.chooseMove(board, color, options));
}

const asMove = (move) => (Array.isArray(move) ? { r: move[0], c: move[1] } : move);

function thinkMove(board, color, options) {
  const { mode } = game;
  if (typeof Worker === "undefined") {
    return Promise.resolve(pickMove(mode, board, color, options));
  }
  try {
    aiWorker ||= new Worker(new URL("./ai-worker.js", import.meta.url), { type: "module" });
  } catch {
    return Promise.resolve(pickMove(mode, board, color, options));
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
      finish(asMove(event.data.move));
    };
    const onError = () => {
      stopWorker();
      finish(pickMove(mode, board, color, options));
    };
    worker.addEventListener("message", onMessage);
    worker.addEventListener("error", onError);
    worker.postMessage({ id, mode, board, color, options });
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
  if (game.mode === "gomoku") {
    // 五子棋一颗顶一片：最多拿三颗，也不许一染就染成五连。
    const count = Math.min(3, Math.max(1, Math.round(countStones(game.board).white * ratio * 0.5)));
    const taken = [];
    for (let i = 0; i < count; i += 1) {
      const cell = gomoku.quietSwap(game.board, WHITE, null);
      if (!cell) break;
      game.board = gomoku.smear(game.board, cell, BLACK);
      taken.push(cell);
    }
    game.lastFlips = taken;
    game.lastMove = null;
    game.lastPlay = null;
    if (taken.length) sfx.flips(taken.length, true);
    return;
  }
  const { board, taken } = seizeMany(game.board, WHITE, ratio);
  game.board = board;
  game.lastFlips = taken.map(({ r, c }) => [r, c]);
  game.lastMove = null;
  game.lastPlay = null;
  sfx.flips(taken.length, true);
}

/** 扣手腕。返回 null 没发生 / "held" 这一手没了 / "free" 还能下。 */
async function maybeTap(force = false) {
  const { diff } = game;
  if (!force) {
    if (calm || !hasRoom() || !diff.tapEvery || !game.hostMoves || game.hostMoves % diff.tapEvery !== 0) return null;
    // 桌上白子还少的时候不按：没挣开就让她连走一手，等于开局清台。
    if (game.mode === "othello" && countStones(game.board).white < 5) return null;
    if (Math.random() > diff.tapChance) return null;
  }
  const token = tick;
  const target = diff.tapTarget;
  const price = priceOf("tapYield", diff.id, game.stakeTimes);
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
    await demand([charge("tapYield", { amount: price })], { force: true, yielded: true });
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
  if (countStones(game.board).white >= 3) {
    const cell = game.mode === "gomoku"
      ? asMove(gomoku.quietSwap(game.board, WHITE, null))
      : stealStone(game.board, WHITE);
    if (cell) {
      stain(cell.r, cell.c, BLACK);
      flash.hit("steal");
    }
  }
  sfx.snap();
  renderBoard();
  await wait(900);
  if (stale(token)) return null;
  await demand([charge("tap")], { force: "soft" });
  return "held";
}

/** 滚动征收池：数字每秒往上滚。压住就免单，下次加倍，交了就停，拖到底加两成再抹掉一片子。 */
async function maybePool(force = false) {
  const { diff } = game;
  if (!force) {
    if (calm || !hasRoom() || !diff.poolEvery || !game.hostMoves) return false;
    if (game.hostMoves % poolGap(diff.poolEvery, diff.id, game.mode) !== 0) return false;
  }
  const token = tick;
  const start = Date.now();
  // 上一次让你压住了，这一次加倍。
  const doubled = game.poolDouble;
  game.poolDouble = false;
  const times = game.stakeTimes * poolRate(diff.id, game.mode) * (doubled ? 2 : 1);
  const amountNow = () => Math.round(poolAmount(diff.id, (Date.now() - start) / 1000) * times);
  let left = diff.resistTaps;
  let shown = amountNow();
  game.pool = { amount: shown };
  ui.pool.classList.remove("critical");
  const line = pick(doubled ? "poolDouble" : "pool");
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
    if (progress > 0.55 && !ui.pool.classList.contains("critical")) {
      // 临界：她整张脸压上来，不按就不走。
      ui.pool.classList.add("critical");
      sfx.slam(true);
      replay(document.body, "quake");
    }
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
  ui.pool.classList.remove("critical");
  sfx.poolOff();

  if (result === "yield") {
    sayKind("poolYield");
    renderBoard();
    await demand([charge("poolYield", { amount: shown })], { force: true, yielded: true });
  } else if (result === "stop") {
    setPortrait("idle");
    sayKind("poolStop");
    sfx.relief();
    renderBoard();
    // 压住就是真免单，一分不扣；账记在下一次头上。
    game.poolDouble = true;
    await wait(700);
  } else {
    setPortrait("win");
    sayKind("poolBurst");
    if (countStones(game.board).white >= 4) seize(0.25);
    flash.hit("steal");
    renderBoard();
    await wait(900);
    if (stale(token)) return false;
    const amount = Math.round(poolBurst(diff.id, diff.poolMs / 1000) * times);
    await demand([charge("pool", { amount })], { force: true });
  }
  return true;
}

/** 连着听她几手，她就贴上来。 */
async function maybePress(force = false) {
  const { diff } = game;
  if (!force && (calm || !hasRoom() || !diff.pressEvery || game.followStreak < diff.pressEvery)) return false;
  const token = tick;
  const price = priceOf("pressYield", diff.id, game.stakeTimes);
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
    await demand([charge("pressYield", { amount: price })], { force: true, yielded: true });
  } else if (result === "stop") {
    setPortrait("caught");
    sayKind("pressStop");
    sfx.relief();
    renderBoard();
  } else {
    setPortrait("win");
    sayKind("pressFail");
    if (countStones(game.board).white >= 3) seize(0.5);
    flash.hit("steal");
    renderBoard();
    await wait(900);
    if (stale(token)) return false;
    await demand([charge("press")], { force: "soft" });
  }
  return true;
}

/** 一局一次。同意就翻倍；不同意，照样翻倍，再加一笔顶嘴费。 */
async function maybeClause(force = false) {
  if (!force) {
    if (calm || game.mode === "gomoku" || game.clauseSeen || game.hostMoves < 5) return false;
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
  const five = game.mode === "gomoku";
  if (five && game.playerMoves < 3) return;
  if (Math.random() > game.diff.temptChance) return;
  const cell = five ? farCell() : chooseTemptCell(game.board, WHITE);
  if (!cell) return;
  game.marked = { r: cell.r, c: cell.c };
  setPortrait("tease");
  sayKind("tempt");
  sfx.invite();
}

/** 她替你下。返回 true 表示这一手已经由她落了。 */
async function maybeOffer(force = false) {
  if (!force && !mayDrop(game.diff.offerChance)) return false;
  const five = game.mode === "gomoku";
  if (!five && !hasMove(game.board, WHITE)) return false;
  const token = tick;
  const { id } = game.diff;
  game.offer = true;
  game.lastDrop = game.hostMoves;
  setPortrait("tease");
  const line = pick("offer");
  $("offer-text").textContent = line;
  $("offer-price").textContent = formatYuan(priceOf("offer", id, game.stakeTimes));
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
    await demand([charge("refuse")]);
    return false;
  }
  const move = five
    ? asMove(gomoku.chooseMove(game.board, WHITE, { level: "normal" }))
    : chooseHelpfulMove(game.board, WHITE);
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
  await demand([charge("offer")], { force: "soft" });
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

/** 棋下完没有。下完了就去清算，返回 true。 */
async function settled() {
  if (!game || game.over) return true;
  if (game.mode === "gomoku") {
    if (!gomoku.findWin(game.board) && !gomoku.isFull(game.board)) return false;
  } else if (!isGameOver(game.board)) {
    return false;
  }
  endGame();
  return true;
}

/* ---------- 死位 ---------- */

/** 离战场最远的一格废地。 */
function farCell() {
  const from = game.lastMove ? [game.lastMove.r, game.lastMove.c] : gomoku.CENTER;
  return asMove(gomoku.deadCell(game.board, from));
}

/** 你有便宜可占、或者有洞必须补的时候，另一头那格没用的地方。 */
function deadTarget() {
  if (game.mode === "gomoku") {
    const point = gomoku.criticalPoint(game.board, WHITE);
    return point ? asMove(gomoku.deadCell(game.board, point.cell)) : null;
  }
  const moves = legalMoves(game.board, WHITE);
  const prize =
    moves.find(isCorner) || moves.find((move) => applyMove(game.board, move.r, move.c, WHITE).flips.length >= 6);
  const bait = prize && chooseTemptCell(game.board, WHITE);
  if (!bait || isCorner(bait) || (bait.r === prize.r && bait.c === prize.c)) return null;
  return { ...bait, corner: isCorner(prize) };
}

function maybeDead(force = false) {
  game.dead = null;
  if (!force && (calm || game.playerMoves - game.deadAt < 3 || Math.random() > game.diff.deadChance)) return false;
  let cell = deadTarget();
  if (!cell && force) cell = game.mode === "gomoku" ? farCell() : chooseTemptCell(game.board, WHITE);
  if (!cell) return false;
  game.marked = null;
  game.dead = { r: cell.r, c: cell.c, word: Math.random() < 0.5 ? "死" : "送", corner: Boolean(cell.corner) };
  game.deadAt = game.playerMoves;
  setPortrait("tease");
  flash.hit("dare");
  sayKind(game.dead.corner ? "deadCorner" : "dead");
  sfx.invite();
  return true;
}

/* ---------- 五子棋 ---------- */

/** 她连落第二颗用的格子；不靠这一手直接成五。 */
function secondCell() {
  const cell = gomoku.chooseMove(game.board, BLACK, { level: "normal" });
  if (!cell || gomoku.winLine(gomoku.smear(game.board, cell, BLACK), cell)) return null;
  return asMove(cell);
}

async function hostTurnGomoku() {
  const token = tick;
  game.busy = true;
  game.turn = BLACK;
  game.marked = null;
  game.dead = null;
  ui.turnHint.textContent = game.hostMoves || game.boughtFirst ? HINT.thinking : HINT.first;
  renderBoard();
  await wait(420);
  if (stale(token) || (await settled())) return;

  const { id, timeMs, doubleMove } = game.diff;
  const move = await thinkMove(game.board, BLACK, { level: id, timeMs });
  if (stale(token)) return;
  const made = move ? gomoku.nameMove(game.board, [move.r, move.c], BLACK) : "";
  if (!move || !playStone(move, BLACK)) {
    await playerTurn();
    return;
  }
  game.hostMoves += 1;
  const linked = Boolean(made) && made !== "five";
  setPortrait(made ? "win" : "idle");
  if (made === "doubleThree") sayKind("hostDouble");
  else if (linked) sayKind("chain");
  else if (!made) chatter(gomoku.criticalPoint(game.board, WHITE)?.kind === "win" ? "hostBehind" : "hostMove");
  renderBoard();
  await wait(linked ? 800 : 420);
  if (stale(token) || (await settled())) return;
  if (linked) await demand([charge("chain")]);
  if (stale(token)) return;

  maybeCurtain();
  const greedy = !calm && game.doubles < 1 && game.playerMoves > 2 && Math.random() < doubleMove;
  const extra = greedy ? secondCell() : null;
  let cheated = Boolean(extra);
  if (extra) {
    game.doubles += 1;
    await openCheatWindow(extra, false, EMPTY);
  } else {
    cheated = await maybeCheat();
  }
  if (stale(token) || game.over) return;
  if (cheated) {
    await wait(500);
    if (stale(token)) return;
  }
  if (await settled()) return;
  await playerTurn();
}

/** 你刚连出样子：双三算违规拿掉，活三冲四当面废掉一颗。 */
async function ruinMove(cell, made, force = "") {
  if (calm && !force) return;
  const token = tick;
  const { forbidChance, smearChance, smearCap } = game.diff;
  const room = game.smears < smearCap;
  const double = made === "doubleThree";
  const forbid =
    force === "forbid" ||
    (!force &&
      (double ? Math.random() < forbidChance : made === "three" && room && Math.random() < forbidChance * 0.3));
  if (forbid) {
    game.broken = reach(game.board, WHITE);
    if (!double) game.smears += 1;
    stain(cell[0], cell[1], EMPTY);
    setPortrait("tease");
    flash.hit("forbid");
    sayKind("forbid");
    renderBoard();
    await wait(1000);
    if (!stale(token)) await askQuote("forbid", true);
    return;
  }
  if (!force && (!made || made === "five" || !room || Math.random() >= smearChance)) return;
  const victim = gomoku.stoneToRuin(game.board, cell, WHITE);
  if (!victim) return;
  const first = game.smears === 0;
  game.broken = reach(game.board, WHITE);
  game.smears += 1;
  // 染黑要是正好替她连成五，就改成抹掉：她要的是你难受，不是草草收场。
  const black = gomoku.smear(game.board, victim, BLACK);
  stain(victim[0], victim[1], gomoku.winLine(black, victim) ? EMPTY : BLACK);
  const kind = game.boughtFirst ? "smearFirst" : "smear";
  setPortrait("win");
  flash.hit("smear");
  sayKind(kind);
  renderBoard();
  await wait(1000);
  if (stale(token)) return;
  if (first) {
    const line = !game.boughtFirst && game.broken >= 3 ? LINES.smear[0] : pick(kind);
    await demand([charge("ruin")], { force: true, line });
  } else {
    await askQuote("ruin", true);
  }
}

/** 开局卡：先手归谁和入场税一次认完，点哪个就按哪个的数划走。返回 true 表示你先下。 */
async function offerFirst() {
  const token = tick;
  const line = pick("first");
  const squeeze = squeezeOf(game.diff.id, game.mode);
  const bills = { yield: openingLines(false, game.diff.id, squeeze), buy: openingLines(true, game.diff.id, squeeze) };
  $("first-text").textContent = line;
  $("btn-first-buy").textContent = `抢先手 · 合并支付 ${formatYuan(sumLines(bills.buy))} 开局`;
  $("btn-first-yield").textContent = `认命后手 · 交入场税 ${formatYuan(sumLines(bills.yield))} 开局`;
  game.first = true;
  setPortrait("tease");
  say(line);
  sfx.popup();
  renderBoard();
  const bought = await waitForPlayer("_firstResolve", 0, false);
  if (stale(token)) return false;
  game.first = false;
  game.boughtFirst = bought;
  deduct(bought ? bills.buy : bills.yield);
  setPortrait(bought ? "tease" : "win");
  sayKind(bought ? "firstBuy" : "firstYield");
  renderBoard();
  await wait(700);
  return bought;
}

/* ---------- 回合 ---------- */

const isCorner = ({ r, c }) => (r === 0 || r === SIZE - 1) && (c === 0 || c === SIZE - 1);

async function hostTurn() {
  if (!game || game.over) return;
  if (game.mode === "gomoku") {
    await hostTurnGomoku();
    return;
  }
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
    if (fee) hang(game.pending, [charge("flip", { amount: fee })]);
    if (corner) hang(game.pending, [charge("corner")]);
    endGame();
    return;
  }
  if (corner) await askQuote("corner");
  if (stale(token)) return;
  if (fee) await demand([charge("flip", { amount: fee })], { force: played.flips.length > BIG_FLIP && "soft" });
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
  if (game.mode === "gomoku") return settled();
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
    await demand([charge("time")], { force: true });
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
  for (const event of [maybeExitKey, maybeCall, maybeClause, maybePool, maybePress]) {
    if (pressed) break;
    pressed = await event();
    if (stale(token)) return;
  }
  if (await handOver(token)) return;
  if (stale(token)) return;

  game.marked = null;
  game.dead = null;
  // 赢面就在眼前的时候，死位优先于别的花样。
  if (!pressed && !maybeDead()) {
    const taken = await maybeOffer();
    if (stale(token)) return;
    if (taken) {
      if (await settled()) return;
      await hostTurn();
      return;
    }
    if (!maybePopup()) maybeTempt();
  }

  game.busy = false;
  ui.turnHint.textContent = HINT.yours;
  if (!game.marked && !game.dead) remark();
  renderBoard();
}

/** 落子，顺便判断是听了她的，还是没听。返回 null 表示这一格下不了。 */
function commitPlayerMove(choice, made = "") {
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
  } else if (game.mode === "gomoku") {
    chatter(made ? "playerGood" : "playerBad");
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
  const five = game.mode === "gomoku";
  if (five ? game.board[r][c] !== EMPTY : !applyMove(game.board, r, c, WHITE)) return;
  const token = tick;
  const trap = game.dead;
  const fell = Boolean(trap && trap.r === r && trap.c === c);
  game.dead = null;
  const choice = trap || five ? { r, c, talked: Boolean(trap) } : await maybeRedirect(r, c);
  if (choice.aborted || stale(token) || game.over) return;
  const made = five ? gomoku.nameMove(game.board, [r, c], WHITE) : "";
  const move = commitPlayerMove(choice, made);
  if (!move) {
    renderBoard();
    return;
  }
  if (fell) {
    markDeath(game.account);
    setPortrait("win");
    flash.hit("death");
    const jeer = lineFor(trap.corner ? "deadCornerTaken" : "deadTaken");
    say(jeer);
    renderTop();
    await wait(900);
    if (stale(token)) return;
    await demand([charge("death")], { force: true, line: jeer });
  } else {
    if (trap) sayKind("deadIgnored");
    await wait(choice.talked || move.followed || move.refused ? 800 : 380);
  }
  if (stale(token)) return;
  if (!five && isGameOver(game.board) && move.followed) hang(game.pending, [charge("follow")]);
  if (await settled()) return;
  if (five && !fell) {
    await ruinMove([r, c], made);
    if (stale(token) || (await settled())) return;
  }
  if (move.followed) await askQuote("follow");
  else if (move.refused) await demand([charge("refuse")]);
  if (stale(token)) return;
  await hostTurn();
}

/* ---------- 清算与开局 ---------- */

async function endGame() {
  if (!game || game.over) return;
  const token = tick;
  game.over = true;
  game.ending = true;
  game.busy = true;
  game.marked = null;
  game.dead = null;
  game.curtain = null;
  game.popup = false;
  hideEvents();
  const five = game.mode === "gomoku";
  const { black, white } = countStones(game.board);
  const line5 = five ? gomoku.findWin(game.board) : null;
  if (line5) game.winCells = line5.line;
  const lead = five ? (line5 ? (line5.color === WHITE ? 1 : -1) : 0) : white - black;
  const won = lead > 0;
  const drawn = lead === 0;
  renderBoard();
  setPortrait(won ? "caught" : "win");
  await sleep(700);
  if (stale(token)) return;

  const last = finalLine({
    winner: won ? "player" : drawn ? "draw" : "host",
    // 五子棋没有子数差可算，按她落了几手抬价。
    margin: five ? 20 + game.hostMoves * 3 : black - white,
    difficulty: game.diff.id,
    proxy: game.proxyAccepted,
  });
  last.amount *= game.stakeTimes;
  const line = pick(won ? "slipFinalWin" : drawn ? "slipFinalDraw" : "slipFinalLose");
  if (!(await demand([last], { force: true, line })) || stale(token)) return;
  await sleep(500);
  if (stale(token)) return;
  await flash.idle();
  if (stale(token)) return;
  // 榨干的那一局，先让你跟她对视一眼，再看账单。
  if (accountState(game.account).empty) {
    setPortrait("win");
    flash.hit("final");
    await flash.idle();
    if (stale(token)) return;
  }
  showClearing({ black, white, won, drawn });
}

function showClearing({ black, white, won, drawn }) {
  lastLost = !won && !drawn;
  const { account, diff } = game;
  const bill = buildClearing(account);
  const now = new Date();
  const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const outcome = won ? "你赢了" : drawn ? "平局" : "你输了";
  $("result-title").textContent =
    game.mode === "gomoku"
      ? `${outcome} · 第 ${game.hostMoves + game.playerMoves} 手`
      : `${outcome} · 你 ${white} : ${black} 她`;
  $("result-line").textContent = pick(won ? "win" : drawn ? "draw" : "lose");
  stages.result.set(won && !bill.empty ? "idle" : "win");
  $("clear-meta").textContent =
    `${now.getMonth() + 1}月${now.getDate()}日 ${time}　第 ${store.round} 局　${game.mode === "gomoku" ? "五子棋" : "黑白棋"} · ${diff.name} 底注 ${STAKES[diff.id].label}`;
  $("clear-open").textContent = formatYuan(bill.opening);
  $("clear-close-label").textContent = bill.overdrawn ? "透支额" : "最终余额";
  $("clear-drained").textContent = `${bill.drained}%`;
  $("clear-confirms").textContent = `${bill.confirms} 次`;
  $("clear-yields").textContent = `${bill.yields} 次`;
  $("clear-deaths").textContent = `${bill.deaths} 次`;
  $("clear-warnings").textContent = `${bill.warnings} 次`;
  $("clear-rows").replaceChildren(...bill.rows.map((row) => billRow(row)));
  $("clear-fill").style.width = "100%";
  $("drained").hidden = !bill.empty;
  $("drained-note").textContent = pick("blocked");
  ui.result.classList.toggle("empty", bill.empty);
  store.round += 1;
  economy.finishRound(won);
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
  // 上一局的扣款红字不带进新账。
  ui.delta.textContent = "";
  ui.delta.classList.remove("show");
  ui.tab.classList.remove("hit");
  renderAccount();
  store.visits += 1;
  sayKind(again ? "restart" : "greet", { open: spoken(game.account.opening) });
  ui.turnHint.textContent = game.mode === "gomoku" ? "" : HINT.first;
  renderBoard();
  await wait(game.mode === "gomoku" ? 500 : 1100);
  if (stale(token)) return;
  if (game.mode !== "gomoku") {
    await demand([charge("entry")], { force: true, line: pick("slipFirst") });
    if (stale(token)) return;
  } else {
    const mine = await offerFirst();
    if (stale(token)) return;
    if (mine) {
      await playerTurn();
      return;
    }
  }
  await hostTurn();
}

/** 回大厅。没下完的棋直接作废，不收钱。 */
function goHub() {
  cancelPending();
  tick += 1;
  game = null;
  setPortrait("idle");
  renderTop();
  hub.open();
}

/** 钱包空了先让玩家挑：去挣、去借，还是只拿这一局的额度玩。 */
async function sitDown(diffId, again = false) {
  if (economy.balance <= 0 && !(await hub.dialogs.guide({ session: true }))) return;
  beginMatch(diffId, again);
}

/** 门禁答过一次，这台设备记 180 天。 */
const ADULT_DAYS = 180;
const isAdult = () => Number(localStorage.getItem("jy-adult-until") || 0) > Date.now();

function goTitle() {
  cancelPending();
  tick += 1;
  game = null;
  setPortrait("idle");
  show(ui.title);
  setMode(store.mode, isReturning(store.visits) ? LINES.returning[0] : "");
  renderTop();
}

/* ---------- 交互绑定 ---------- */

/** 标题页切模式：她说的话、规则、难度说明一起换。回头的人先挨一句。 */
function setMode(mode, line = "") {
  store.mode = mode;
  ui.modeBtns.forEach((el) => {
    const on = el.dataset.mode === mode;
    el.classList.toggle("on", on);
    el.setAttribute("aria-pressed", String(on));
  });
  titleWriter.say(line || MODES[mode].title);
  $("mode-rule").textContent = MODES[mode].rule;
  document.querySelectorAll("[data-diff]").forEach((el) => {
    const diff = DIFFICULTIES[el.dataset.diff];
    el.querySelector("span").textContent = mode === "gomoku" ? diff.gomokuBlurb : diff.blurb;
  });
  ui.title.dataset.mode = mode;
  fillHowto();
}

function fillHowto() {
  $("howto-list").replaceChildren(
    ...howtoFor(store.mode).map(([title, text]) => {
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
    hang(game.pending, [charge("refuse")]);
    renderAccount();
    renderBoard();
  }
}

function bind() {
  const on = (id, handler) => $(id).addEventListener("click", handler);
  // 切到后台时浏览器会把片子停掉，回来接着放。
  document.addEventListener("visibilitychange", () => !document.hidden && onStage?.start());
  on("btn-enter", () => {
    localStorage.setItem("jy-adult-until", String(Date.now() + ADULT_DAYS * 864e5));
    sfx.click();
    goHub();
  });
  on("btn-leave", () => show(ui.leave));
  on("btn-back-gate", () => show(ui.gate));
  document.querySelectorAll("[data-diff]").forEach((el) => {
    el.addEventListener("click", () => sitDown(el.dataset.diff));
  });
  ui.modeBtns.forEach((el) => {
    el.addEventListener("click", () => {
      sfx.click();
      setMode(el.dataset.mode);
    });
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
  on("btn-sound-hub", toggleSound);
  on("btn-hub", goHub);
  on("btn-hub-result", goHub);
  ui.objectBtn.addEventListener("click", catchHer);
  ui.rejectBtn.addEventListener("click", refuse);
  ui.skipBtn.addEventListener("click", () => {
    typewriter.finish();
    if (game && game.busy) game.skipWait = true;
  });
  const again = () => sitDown(game ? game.diff.id : "normal", true);
  ui.restartBtn.addEventListener("click", again);
  on("btn-again", again);
  on("btn-quit", askQuit);
  // 真正的出口：任何时候、任何弹层上面都点得到，从不拦人。
  on("btn-escape", goTitle);
  on("btn-key-yes", () => resolveIf("_keyResolve", true));
  on("btn-key-no", () => resolveIf("_keyResolve", false));
  on("btn-call-pay", () => resolveIf("_callResolve", true));
  on("btn-title", goTitle);

  ui.slipBtn.addEventListener("click", () => {
    if (game && canConfirm(game.pledge)) resolveIf("_slipResolve", true);
  });
  ui.quoteBtn.addEventListener("click", () => {
    if (game && game.quote && quoteAmount(game.quote) && canConfirm(game.pledge)) resolveIf("_quoteResolve", true);
  });
  $("slip-check").addEventListener("change", (event) => togglePledge("slip", event.target.checked));
  $("quote-check").addEventListener("change", (event) => togglePledge("quote", event.target.checked));
  for (const where of ["slip", "quote"]) {
    const input = $(`${where}-type`);
    for (const type of ["input", "compositionend"]) {
      input.addEventListener(type, () => typePledge(where, input.value));
    }
  }
  // 安全出口：不签，直接走，一分不扣。
  on("btn-slip-exit", goTitle);
  on("btn-quote-exit", goTitle);

  on("btn-gift", giveStone);
  on("btn-first-buy", () => resolveIf("_firstResolve", true));
  on("btn-first-yield", () => resolveIf("_firstResolve", false));
  on("btn-allin-yes", () => resolveIf("_allinResolve", true));
  on("btn-allin-no", () => resolveIf("_allinResolve", false));
  on("btn-flash", () => flash.release());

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
    forceSlip: (kind = "steal") => run(() => demand([charge(kind)], { force: true })),
    forceCurtain: () => maybeCurtain(true),
    forcePopup: () => maybePopup(true),
    forceEnd: endGame,
    pose: setPortrait,
    forceFirst: () => run(offerFirst),
    forceGift: giveStone,
    forceAllIn: () => run(() => maybeAllIn(true)),
    forceExitKey: () => run(() => maybeExitKey(true)),
    forceCall: () => run(() => maybeCall(true)),
    forceSmear: (cell) => run(() => ruinMove(cell, "three", "smear")),
    forceForbid: (cell) => run(() => ruinMove(cell, "doubleThree", "forbid")),
    forceDead() {
      const shown = maybeDead(true);
      renderBoard();
      return shown && game.dead;
    },
    flash: (name) => flash.hit(name),
    release: () => flash.release(),
    flashCounts: () => ({ ...flash.counts }),
    setMode,
    setBoard(board) {
      game.board = cloneBoard(board);
      game.lastMove = null;
      game.lastPlay = null;
      renderBoard();
    },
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
        account: { opening, balance, paid, confirms, yields, deaths: game.account.deaths, entries: game.account.entries.length },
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
        mode: game.mode,
        dead: game.dead,
        first: game.first,
        allin: game.allin,
        exitKey: game.exitKey,
        call: game.call && { ...game.call, left: callLeft(game.call) },
        warnings: game.account.warnings,
        slope: game.slope,
        stakeTimes: game.stakeTimes,
        boughtFirst: game.boughtFirst,
        pledge: game.pledge,
        flash: { state: flash.state, name: flash.name },
        winCells: game.winCells,
        board: cloneBoard(game.board),
      };
    },
    legal() {
      if (!game) return [];
      return game.mode === "gomoku" ? gomoku.emptyCells(game.board).map(asMove) : legalMoves(game.board, WHITE);
    },
    DIFFICULTIES,
  };
}

function boot() {
  bind();
  setMode(store.mode);
  if (isAdult()) {
    goHub();
  } else {
    renderTop();
    show(ui.gate);
  }
  if (new URLSearchParams(location.search).has("debug")) {
    window.__jiangye = debugApi();
  }
}

boot();
