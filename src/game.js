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
import { HOWTO, fill, pick } from "./dialogue.js";

const PORTRAIT = {
  idle: "assets/host-idle.jpg",
  tease: "assets/host-tease.jpg",
  caught: "assets/host-caught.jpg",
  win: "assets/host-win.jpg",
};

const $ = (id) => document.getElementById(id);

const ui = {
  gate: $("gate"),
  leave: $("leave"),
  title: $("title"),
  play: $("play"),
  result: $("result"),
  howto: $("howto"),
  board: $("board"),
  portrait: $("portrait"),
  line: $("line"),
  speaker: $("speaker"),
  youCount: $("you-count"),
  hostCount: $("host-count"),
  turnHint: $("turn-hint"),
  turnTitle: $("turn-title"),
  yieldHint: $("yield-hint"),
  diffLabel: $("diff-label"),
  objectBtn: $("btn-object"),
  skipBtn: $("btn-skip"),
  rejectBtn: $("btn-reject"),
  restartBtn: $("btn-restart"),
  special: $("special"),
  popup: $("popup"),
  curtainBtn: $("btn-curtain"),
  timer: $("timer"),
  timerFill: $("timer-fill"),
  legalToggle: $("legal-toggle"),
  soundBtn: $("btn-sound"),
  soundPlayBtn: $("btn-sound-play"),
  resultPortrait: $("result-portrait"),
  resultTitle: $("result-title"),
  resultBody: $("result-body"),
  resultLine: $("result-line"),
  tap: $("tap"),
  honey: $("honey"),
  honeyWash: $("honey-wash"),
  redirect: $("redirect"),
  offer: $("offer"),
};

const store = {
  get tribute() {
    return Number(localStorage.getItem("jy-tribute") || 0);
  },
  set tribute(v) {
    localStorage.setItem("jy-tribute", String(v));
  },
  get round() {
    return Number(localStorage.getItem("jy-round") || 1);
  },
  set round(v) {
    localStorage.setItem("jy-round", String(v));
  },
  get sound() {
    return localStorage.getItem("jy-sound") !== "0";
  },
  set sound(v) {
    localStorage.setItem("jy-sound", v ? "1" : "0");
  },
};

let audioCtx = null;
let game = null;
let tick = 0;
let aiWorker = null;
let aiSeq = 0;

function beep(freq, dur = 0.08, type = "triangle", gain = 0.04) {
  if (!store.sound) return;
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.value = gain;
    osc.connect(g);
    g.connect(audioCtx.destination);
    osc.start();
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    osc.stop(audioCtx.currentTime + dur);
  } catch {
    /* ignore */
  }
}

function show(screen) {
  for (const el of [ui.gate, ui.leave, ui.title, ui.play, ui.result]) {
    el.hidden = el !== screen;
  }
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

function setPortrait(kind) {
  const src = PORTRAIT[kind] || PORTRAIT.idle;
  ui.portrait.src = src;
  ui.portrait.alt = `绛夜·${kind === "tease" ? "指向你" : kind === "caught" ? "被抓住" : kind === "win" ? "得意" : "日常"}`;
  if (game) game.portrait = kind;
}

function say(text) {
  const line = fill(text, lineVars());
  ui.line.textContent = line;
  if (game) game.line = line;
}

function sayKind(kind) {
  say(pick(kind));
}

function stale(token) {
  return token !== tick || !game;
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

function resolveIf(key, value) {
  if (!game || !game[key]) return;
  game[key](value);
  game[key] = null;
}

function hideEvents() {
  for (const el of [ui.special, ui.popup, ui.tap, ui.honey, ui.redirect, ui.offer, ui.honeyWash, ui.timer, ui.curtainBtn]) {
    if (el) el.hidden = true;
  }
}

function cancelPending() {
  stopWorker();
  hideEvents();
  if (!game) return;
  resolveIf("_cheatResolve");
  resolveIf("_offerResolve", false);
  resolveIf("_specialResolve", false);
  resolveIf("_tapResolve", false);
  resolveIf("_honeyResolve", false);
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
  const diff = DIFFICULTIES[diffId];
  return {
    diff,
    board: createBoard(),
    turn: BLACK,
    hostMoves: 0,
    playerMoves: 0,
    yields: 0,
    followStreak: 0,
    proxyAccepted: false,
    skipNextPlayer: false,
    showLegal: !diff.hideLegal,
    marked: null,
    honey: null,
    honeySeen: false,
    honeyOn: false,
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
    lastFlips: [],
  };
}

function releasePlayer() {
  if (!game || game.over) return;
  if (game.turn !== WHITE) return;
  if (game.popup || game.special || game.offer || game.tap || game.honeyOn || game.redirect || game.cheat) return;
  game.busy = false;
  if (ui.turnHint.textContent === "盘面有异样，快异议" || ui.turnHint.textContent === "绛夜思考中") {
    ui.turnHint.textContent = "轮到你落白子";
  }
}

function blocking() {
  return Boolean(
    game &&
      (game.popup ||
        game.special ||
        game.offer ||
        game.tap ||
        game.honeyOn ||
        game.redirect ||
        game.cheat),
  );
}

function renderTop() {
  document.querySelectorAll(".round-num").forEach((el) => {
    el.textContent = String(store.round);
  });
  document.querySelectorAll(".tribute-num").forEach((el) => {
    el.textContent = String(store.tribute);
  });
  const soundLabel = store.sound ? "声 ON" : "声 OFF";
  if (ui.soundBtn) ui.soundBtn.textContent = soundLabel;
  if (ui.soundPlayBtn) ui.soundPlayBtn.textContent = soundLabel;
  if (!game) return;
  const { black, white } = countStones(game.board);
  ui.youCount.textContent = String(white);
  ui.hostCount.textContent = String(black);
  ui.diffLabel.textContent = game.diff.name;
  ui.yieldHint.textContent = `屈服 ${game.yields}`;
  ui.legalToggle.hidden = false;
  ui.legalToggle.textContent = game.showLegal ? "隐藏可下" : "可下位置";
  if (game.over) ui.turnTitle.textContent = "本局结束";
  else if (game.turn === WHITE) ui.turnTitle.textContent = "你的回合";
  else ui.turnTitle.textContent = "绛夜的回合";
}

function cellEl(r, c) {
  return ui.board.querySelector(`[data-r="${r}"][data-c="${c}"]`);
}

function renderBoard() {
  if (!game) return;
  const moves = game.turn === WHITE && !game.busy ? legalMoves(game.board, WHITE) : [];
  const legal = new Set(moves.map((m) => keyOf(m.r, m.c)));
  ui.board.classList.toggle("honey-on", Boolean(game.honeyOn));
  ui.honeyWash.hidden = !game.honeyOn;
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const el = cellEl(r, c);
      const v = game.board[r][c];
      el.className = "cell";
      el.disabled =
        game.busy ||
        game.turn !== WHITE ||
        game.over ||
        blocking();
      if (game.curtain && c >= game.curtain.from && c <= game.curtain.to) {
        el.classList.add("curtained");
        el.disabled = true;
      }
      const stone = el.querySelector(".stone");
      stone.className = "stone";
      if (v === BLACK) stone.classList.add("black");
      else if (v === WHITE) stone.classList.add("white");
      else stone.classList.add("empty");
      if (game.honey && game.honey.r === r && game.honey.c === c) {
        stone.classList.add("honey", "shake");
      }
      if (game.lastFlips.some(([fr, fc]) => fr === r && fc === c)) {
        stone.classList.add("flip");
      }
      const hint = el.querySelector(".hint");
      const mark = el.querySelector(".mark");
      hint.hidden = !(game.showLegal && legal.has(keyOf(r, c)) && v === EMPTY);
      mark.hidden = !(game.marked && game.marked.r === r && game.marked.c === c);
    }
  }
  ui.objectBtn.disabled = !game.cheat || game.popup || game.special || game.tap || game.honeyOn || game.redirect || game.over;
  ui.objectBtn.classList.toggle("hot", Boolean(game.cheat) && !game.popup);
  ui.rejectBtn.hidden = false;
  ui.rejectBtn.disabled = !(game.offer || game.special || game.marked || game.redirect || game.honeyOn);
  ui.special.hidden = !game.special;
  ui.popup.hidden = !game.popup;
  ui.curtainBtn.hidden = !game.curtain;
  ui.timer.hidden = !game.cheat;
  ui.tap.hidden = !game.tap;
  ui.honey.hidden = !game.honeyOn;
  ui.redirect.hidden = !game.redirect;
  ui.offer.hidden = !game.offer;
  renderTop();
}

function buildBoard() {
  ui.board.innerHTML = "";
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cell";
      btn.dataset.r = String(r);
      btn.dataset.c = String(c);
      btn.setAttribute("aria-label", `第${r + 1}行第${c + 1}列`);
      btn.innerHTML = `<span class="stone empty"></span><span class="hint" hidden></span><span class="mark" hidden>这里♡</span>`;
      btn.addEventListener("click", () => onCell(r, c));
      ui.board.appendChild(btn);
    }
  }
}

function startCheatTimer() {
  const total = game.diff.objectMs;
  const token = tick;
  let spent = 0;
  let last = Date.now();
  const loop = () => {
    if (token !== tick || !game || !game.cheat) return;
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

function resolveCheat(objected) {
  if (!game || !game.cheat) return;
  const cheat = game.cheat;
  game.cheat = null;
  game.honey = null;
  ui.timer.hidden = true;
  if (objected) {
    if (cheat.fake) {
      game.skipNextPlayer = true;
      setPortrait("tease");
      sayKind("fakeCatch");
      beep(180, 0.16, "sawtooth", 0.05);
    } else {
      game.board[cheat.r][cheat.c] = WHITE;
      setPortrait("caught");
      sayKind("caught");
      beep(620, 0.12);
    }
  } else if (!cheat.fake) {
    setPortrait("win");
    sayKind("cheatSuccess");
    beep(240, 0.14);
  }
  releasePlayer();
  renderBoard();
}

function paintPopup(kind) {
  const prize = kind === "prize";
  game.popupKind = prize ? "prize" : "warn";
  ui.popup.classList.toggle("prize", prize);
  $("popup-kicker").textContent = prize ? "假中奖" : "假警告";
  $("popup-title").textContent = prize ? "你抽中一次免贡？" : "棋盘读数异常";
  $("popup-text").textContent = pick(prize ? "popupPrize" : "popupWarn");
  $("btn-popup-close").textContent = prize ? "领取" : "确认";
}

async function maybePopup(force = false) {
  if (!game || game.diff.popupChance <= 0) return;
  if (!force && Math.random() > game.diff.popupChance) return;
  game.popup = true;
  paintPopup(Math.random() < 0.5 ? "prize" : "warn");
  setPortrait("tease");
  say($("popup-text").textContent);
  renderBoard();
  beep(420, 0.08);
}

async function maybeCurtain() {
  if (!game || game.diff.curtainChance <= 0) return;
  if (Math.random() > game.diff.curtainChance) return;
  const left = Math.random() < 0.5;
  game.curtain = left ? { from: 0, to: 3 } : { from: 4, to: 7 };
  sayKind("curtain");
  renderBoard();
  const token = tick;
  sleep(2600).then(() => {
    if (token !== tick || !game) return;
    game.curtain = null;
    renderBoard();
  });
}

function fillHoneyHearts() {
  const box = $("honey-hearts");
  if (box.childElementCount) return;
  for (let i = 0; i < 28; i += 1) {
    const heart = document.createElement("span");
    heart.textContent = i % 3 === 0 ? "♡" : "♥";
    heart.style.left = `${(i * 37 + 11) % 100}%`;
    heart.style.top = `${(i * 53 + 9) % 100}%`;
    heart.style.fontSize = `${16 + ((i * 7) % 22)}px`;
    heart.style.animationDelay = `${(i % 8) * 80}ms`;
    box.appendChild(heart);
  }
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

async function maybeTap(force = false) {
  if (!game || game.diff.tapChance <= 0 || game.diff.tapEvery <= 0) return false;
  if (!force) {
    if (game.hostMoves < 1 || game.hostMoves % game.diff.tapEvery !== 0) return false;
    if (Math.random() > game.diff.tapChance) return false;
  }
  const token = tick;
  const target = game.diff.tapTarget;
  let left = target;
  game.tap = true;
  game.busy = true;
  $("tap-left").textContent = String(left);
  $("tap-text").textContent = pick("tap");
  setPortrait("tease");
  say($("tap-text").textContent);
  renderBoard();
  beep(360, 0.08);
  runTimedFill($("tap-fill"), game.diff.tapWindowMs, () => game && game.tap);
  const won = await new Promise((resolve) => {
    game._tapResolve = resolve;
    game._tapHit = () => {
      left -= 1;
      $("tap-left").textContent = String(Math.max(0, left));
      beep(520, 0.03, "square", 0.03);
      if (left <= 0 && game._tapResolve) {
        game._tapResolve(true);
        game._tapResolve = null;
      }
    };
    sleep(game.diff.tapWindowMs).then(() => {
      if (token !== tick) return;
      if (game && game.tap && game._tapResolve) {
        game._tapResolve(false);
        game._tapResolve = null;
      }
    });
  });
  if (stale(token)) return true;
  game.tap = false;
  game._tapHit = null;
  if (won) {
    setPortrait("idle");
    sayKind("tapWin");
  } else {
    game.yields += 1;
    const stone = stealStone(game.board, WHITE);
    if (stone) game.board[stone.r][stone.c] = BLACK;
    setPortrait("win");
    sayKind("tapFail");
    beep(160, 0.18, "sawtooth");
  }
  releasePlayer();
  renderBoard();
  return !won;
}

async function maybeHoney(force = false) {
  if (!game || !game.diff.honeyOnce || game.honeySeen) return false;
  if (!force && game.hostMoves < 1) return false;
  const token = tick;
  game.honeySeen = true;
  game.honeyOn = true;
  game.busy = true;
  fillHoneyHearts();
  $("honey-text").textContent = pick("honey");
  setPortrait("tease");
  say($("honey-text").textContent);
  renderBoard();
  beep(300, 0.12);
  const windowMs = 4200;
  runTimedFill($("honey-fill"), windowMs, () => game && game.honeyOn);
  const stopped = await new Promise((resolve) => {
    game._honeyResolve = resolve;
    sleep(windowMs).then(() => {
      if (token !== tick) return;
      if (game && game.honeyOn && game._honeyResolve) {
        game._honeyResolve(false);
        game._honeyResolve = null;
      }
    });
  });
  if (stale(token)) return true;
  game.honeyOn = false;
  if (stopped) {
    setPortrait("idle");
    sayKind("honeyStop");
  } else {
    const seized = seizeMany(game.board, WHITE, 0.28);
    game.board = seized.board;
    game.yields += 1;
    setPortrait("win");
    sayKind("honeyFail");
    beep(150, 0.2, "sawtooth");
  }
  releasePlayer();
  renderBoard();
  return !stopped;
}

async function maybeTempt() {
  if (!game || game.diff.temptChance <= 0) return false;
  if (game.followStreak >= 3) {
    game.special = true;
    game.busy = true;
    setPortrait("tease");
    $("special-art").src = PORTRAIT.tease;
    $("special-text").textContent = pick("special");
    say($("special-text").textContent);
    renderBoard();
    const token = tick;
    const windowMs = 4200;
    runTimedFill($("special-fill"), windowMs, () => game && game.special);
    const failed = await new Promise((resolve) => {
      game._specialResolve = resolve;
      sleep(windowMs).then(() => {
        if (token !== tick) return;
        if (game && game.special && game._specialResolve) {
          game._specialResolve(true);
          game._specialResolve = null;
        }
      });
    });
    if (stale(token)) return true;
    game.special = false;
    if (failed) {
      const seized = seizeMany(game.board, WHITE, 0.5);
      game.board = seized.board;
      game.yields += 1;
      game.followStreak = 0;
      setPortrait("win");
      sayKind("specialFail");
      beep(160, 0.2, "sawtooth");
    } else {
      game.followStreak = 0;
      setPortrait("idle");
      sayKind("specialStop");
    }
    releasePlayer();
    renderBoard();
    return true;
  }
  if (Math.random() > game.diff.temptChance) {
    game.marked = null;
    return false;
  }
  const cell = chooseTemptCell(game.board, WHITE);
  game.marked = cell ? { r: cell.r, c: cell.c } : null;
  if (game.marked) {
    setPortrait("tease");
    sayKind("tempt");
  }
  return false;
}

async function maybeOffer() {
  if (!game || game.diff.offerChance <= 0) return false;
  if (Math.random() > game.diff.offerChance) return false;
  if (!hasMove(game.board, WHITE)) return false;
  game.offer = true;
  game.busy = true;
  $("offer-text").textContent = pick("offer");
  setPortrait("tease");
  say($("offer-text").textContent);
  renderBoard();
  const token = tick;
  const accepted = await new Promise((resolve) => {
    game._offerResolve = resolve;
  });
  if (stale(token)) return true;
  game.offer = false;
  if (!accepted) {
    sayKind("offerNo");
    releasePlayer();
    renderBoard();
    return false;
  }
  const move = chooseHelpfulMove(game.board, WHITE);
  if (move) {
    const played = applyMove(game.board, move.r, move.c, WHITE);
    game.board = played.board;
    game.lastFlips = played.flips;
    game.yields += 1;
    game.proxyAccepted = true;
    game.followStreak = 0;
    game.marked = null;
    setPortrait("win");
    sayKind("offerYes");
    beep(300, 0.1);
    renderBoard();
    await wait(700);
    if (stale(token)) return true;
  }
  return true;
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

async function maybeRedirect(r, c) {
  if (!game || game.diff.goodMoveEvery <= 0) return { r, c, followed: false };
  if (game.hostMoves < 1) return { r, c, followed: false };
  if (game.hostMoves - game.lastGoodMoveHost < game.diff.goodMoveEvery) return { r, c, followed: false };
  if (!isGoodMove(game.board, r, c)) return { r, c, followed: false };
  const advice = chooseTemptCell(game.board, WHITE);
  if (!advice || (advice.r === r && advice.c === c)) return { r, c, followed: false };
  const token = tick;
  game.lastGoodMoveHost = game.hostMoves;
  game.redirect = { r, c, advice };
  game.busy = true;
  $("redirect-text").textContent = pick("redirect");
  $("redirect-cell").textContent = `第${advice.r + 1}行第${advice.c + 1}列 · 这里♡`;
  setPortrait("tease");
  say($("redirect-text").textContent);
  renderBoard();
  const follow = await new Promise((resolve) => {
    game._redirectResolve = resolve;
  });
  if (stale(token)) return { r, c, followed: false, aborted: true };
  game.redirect = null;
  if (follow) {
    game.yields += 1;
    sayKind("redirectFollow");
    return { r: advice.r, c: advice.c, followed: true };
  }
  sayKind("redirectKeep");
  return { r, c, followed: false };
}

async function maybeCheat() {
  if (!game) return;
  const whites = [];
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      if (game.board[r][c] === WHITE) whites.push({ r, c });
    }
  }
  if (!whites.length) return;

  let trigger = false;
  if (game.diff.stealChance > 0) {
    trigger = Math.random() < game.diff.stealChance;
  } else if (game.hostMoves > 0 && game.hostMoves % game.diff.cheatEvery === 0) {
    trigger = Math.random() < game.diff.cheatChance;
  }
  if (!trigger) return;
  const cell = stealStone(game.board, WHITE) || whites[0];
  const fake = Math.random() < game.diff.fakeShake;
  await openCheatWindow(cell, fake);
}

async function openCheatWindow(cell, fake) {
  if (!fake) game.board[cell.r][cell.c] = BLACK;
  game.honey = { r: cell.r, c: cell.c };
  game.cheat = { r: cell.r, c: cell.c, fake };
  game.turn = WHITE;
  game.busy = false;
  setPortrait("tease");
  sayKind("cheatStart");
  ui.turnHint.textContent = "盘面有异样，快异议";
  renderBoard();
  const token = tick;
  await maybePopup();
  if (stale(token) || !game.cheat) return;
  startCheatTimer();
  await new Promise((resolve) => {
    game._cheatResolve = resolve;
    const watch = () => {
      if (token !== tick || !game || !game.cheat) {
        resolve();
        return;
      }
      setTimeout(watch, 50);
    };
    watch();
  });
}

async function hostTurn() {
  if (!game || game.over) return;
  const token = tick;
  game.busy = true;
  game.turn = BLACK;
  game.marked = null;
  renderBoard();
  ui.turnHint.textContent = "绛夜思考中";
  await wait(420);
  if (stale(token) || game.over) return;

  if (!hasMove(game.board, BLACK)) {
    if (isGameOver(game.board)) {
      endGame();
      return;
    }
    sayKind("passHost");
    ui.turnHint.textContent = "绛夜停一手";
    await wait(700);
    if (stale(token)) return;
    await playerTurn();
    return;
  }

  const move = await thinkMove(game.board, BLACK, {
    depth: game.diff.depth,
    endgameEmpty: game.diff.endgameEmpty,
    timeMs: game.diff.timeMs,
    perfect: game.diff.perfect,
  });
  if (stale(token) || game.over) return;
  if (!move) {
    await playerTurn();
    return;
  }
  const played = applyMove(game.board, move.r, move.c, BLACK);
  game.board = played.board;
  game.lastFlips = played.flips;
  game.hostMoves += 1;
  setPortrait("idle");
  sayKind("hostMove");
  beep(340, 0.07);
  renderBoard();
  await wait(380);
  if (stale(token)) return;
  await maybeCurtain();
  await maybeCheat();
  if (stale(token) || game.over) return;
  if (isGameOver(game.board)) {
    endGame();
    return;
  }
  await playerTurn();
}

async function playerTurn() {
  if (!game || game.over) return;
  const token = tick;
  if (isGameOver(game.board)) {
    endGame();
    return;
  }
  if (!hasMove(game.board, WHITE)) {
    sayKind("passPlayer");
    ui.turnHint.textContent = "你停一手";
    game.busy = true;
    renderBoard();
    await wait(800);
    if (stale(token)) return;
    await hostTurn();
    return;
  }
  if (game.skipNextPlayer) {
    game.skipNextPlayer = false;
    sayKind("skip");
    ui.turnHint.textContent = "你的这一手被跳过";
    game.busy = true;
    renderBoard();
    await wait(900);
    if (stale(token)) return;
    await hostTurn();
    return;
  }

  game.turn = WHITE;
  game.busy = true;
  const tapFailed = await maybeTap();
  if (stale(token) || game.over) return;
  if (tapFailed) {
    if (isGameOver(game.board)) {
      endGame();
      return;
    }
    await hostTurn();
    return;
  }
  const honeyFailed = await maybeHoney();
  if (stale(token) || game.over) return;
  if (honeyFailed && isGameOver(game.board)) {
    endGame();
    return;
  }
  const specialHappened = await maybeTempt();
  if (stale(token) || game.over) return;
  if (specialHappened && isGameOver(game.board)) {
    endGame();
    return;
  }
  const offered = specialHappened ? false : await maybeOffer();
  if (stale(token) || game.over) return;
  if (offered) {
    if (isGameOver(game.board)) {
      endGame();
      return;
    }
    if (stale(token)) return;
    await hostTurn();
    return;
  }

  if (!specialHappened) await maybePopup();
  if (stale(token) || game.over) return;

  game.busy = false;
  ui.turnHint.textContent = "轮到你落白子";
  if (!game.marked) sayKind("idle");
  renderBoard();
}

async function commitPlayerMove(r, c) {
  const played = applyMove(game.board, r, c, WHITE);
  if (!played) return false;
  if (game.cheat) resolveCheat(false);
  game.busy = true;
  game.board = played.board;
  game.lastFlips = played.flips;
  game.playerMoves += 1;
  const followed = game.marked && game.marked.r === r && game.marked.c === c;
  if (followed) {
    game.yields += 1;
    game.followStreak += 1;
    setPortrait("tease");
    sayKind("follow");
  } else {
    if (game.marked) sayKind("resist");
    else {
      const mine = countStones(game.board).white - countStones(game.board).black;
      sayKind(mine > 0 ? "playerGood" : "playerBad");
    }
    game.followStreak = 0;
    setPortrait(game.marked ? "tease" : "idle");
  }
  game.marked = null;
  beep(480, 0.07);
  renderBoard();
  return true;
}

async function onCell(r, c) {
  if (!game || game.busy || game.turn !== WHITE || game.over) return;
  if (blocking() && !game.cheat) return;
  if (game.popup || game.special || game.offer || game.tap || game.honeyOn || game.redirect) return;
  if (game.curtain && c >= game.curtain.from && c <= game.curtain.to) return;
  if (!applyMove(game.board, r, c, WHITE)) return;
  const token = tick;
  const decided = await maybeRedirect(r, c);
  if (stale(token) || decided.aborted) return;
  const ok = await commitPlayerMove(decided.r, decided.c);
  if (!ok || stale(token)) return;
  await wait(320);
  if (stale(token)) return;
  if (isGameOver(game.board)) {
    endGame();
    return;
  }
  await hostTurn();
}

function endGame() {
  if (!game || game.over) return;
  game.over = true;
  game.busy = true;
  game.cheat = null;
  game.popup = false;
  game.special = false;
  game.offer = false;
  game.tap = false;
  game.honeyOn = false;
  game.redirect = null;
  const { black, white } = countStones(game.board);
  const bill = settleTribute({
    hostStones: black,
    playerStones: white,
    pointsPerStone: game.diff.pointsPerStone,
    yields: game.yields,
    proxyAccepted: game.proxyAccepted,
  });
  store.tribute = store.tribute + bill.total;
  const hostWon = black > white;
  const playerWon = white > black;
  ui.resultPortrait.src = hostWon ? PORTRAIT.win : playerWon ? PORTRAIT.caught : PORTRAIT.idle;
  ui.resultTitle.textContent = hostWon ? "绛夜收下了这一局" : playerWon ? "你赢了这一局" : "平手";
  ui.resultLine.textContent = hostWon ? pick("win") : playerWon ? pick("lose") : pick("draw");
  ui.resultBody.innerHTML = `
    <div class="bill-row"><span>白子 ${white}　黑子 ${black}</span><b>差额 ${bill.diff}</b></div>
    <div class="bill-row"><span>基础贡额（差额 × ${game.diff.pointsPerStone}）</span><b>${bill.base} 点</b></div>
    <div class="bill-row"><span>屈服 ${game.yields} 次</span><b>加成 ${bill.yieldBonus} 点</b></div>
    <div class="bill-row"><span>代下加成${game.proxyAccepted ? "（曾交给她）" : ""}</span><b>${bill.proxyBonus} 点</b></div>
    <div class="bill-row hero"><span>本局贡额</span><b>${bill.total} 点</b></div>
    <div class="bill-row"><span>累计贡额</span><b>${store.tribute} 点</b></div>
    <p class="note">以上全部是虚拟点数，不会产生任何真实收付。</p>
  `;
  store.round = store.round + 1;
  hideEvents();
  show(ui.result);
  renderTop();
}

async function beginMatch(diffId) {
  cancelPending();
  tick += 1;
  game = freshGame(diffId);
  show(ui.play);
  setPortrait("idle");
  sayKind("greet");
  buildBoard();
  renderBoard();
  const token = tick;
  await wait(600);
  if (stale(token)) return;
  await hostTurn();
}

function fillHowto() {
  $("howto-list").innerHTML = HOWTO.map((t) => `<li>${t}</li>`).join("");
}

function toggleSound() {
  store.sound = !store.sound;
  renderTop();
  if (store.sound) beep(520, 0.06);
}

function openHowto() {
  ui.howto.hidden = false;
}

function bind() {
  $("btn-enter").addEventListener("click", () => {
    sessionStorage.setItem("jy-adult", "1");
    show(ui.title);
    renderTop();
  });
  $("btn-leave").addEventListener("click", () => show(ui.leave));
  $("btn-back-gate").addEventListener("click", () => show(ui.gate));
  document.querySelectorAll("[data-diff]").forEach((btn) => {
    btn.addEventListener("click", () => beginMatch(btn.dataset.diff));
  });
  $("btn-howto").addEventListener("click", openHowto);
  $("btn-howto-play").addEventListener("click", openHowto);
  $("btn-howto-close").addEventListener("click", () => {
    ui.howto.hidden = true;
  });
  ui.soundBtn.addEventListener("click", toggleSound);
  ui.soundPlayBtn.addEventListener("click", toggleSound);
  ui.objectBtn.addEventListener("click", () => {
    if (!game || !game.cheat) return;
    if (game.popup) {
      sayKind("popupBlock");
      return;
    }
    resolveCheat(true);
    resolveIf("_cheatResolve");
  });
  $("btn-popup-close").addEventListener("click", () => {
    if (!game) return;
    game.popup = false;
    renderBoard();
  });
  $("btn-stop").addEventListener("click", () => {
    if (!game || !game.special) return;
    resolveIf("_specialResolve", false);
  });
  $("btn-offer-yes").addEventListener("click", () => resolveIf("_offerResolve", true));
  $("btn-offer-no").addEventListener("click", () => resolveIf("_offerResolve", false));
  $("btn-tap").addEventListener("click", () => {
    if (game && game.tap && game._tapHit) game._tapHit();
  });
  $("btn-honey-stop").addEventListener("click", () => resolveIf("_honeyResolve", true));
  $("btn-redirect-follow").addEventListener("click", () => resolveIf("_redirectResolve", true));
  $("btn-redirect-keep").addEventListener("click", () => resolveIf("_redirectResolve", false));
  ui.rejectBtn.addEventListener("click", () => {
    if (!game) return;
    if (game.special) resolveIf("_specialResolve", false);
    else if (game.offer) resolveIf("_offerResolve", false);
    else if (game.redirect) resolveIf("_redirectResolve", false);
    else if (game.honeyOn) resolveIf("_honeyResolve", true);
    else if (game.marked && !game.busy && game.turn === WHITE) {
      game.marked = null;
      game.followStreak = 0;
      setPortrait("tease");
      sayKind("resist");
      renderBoard();
    }
  });
  ui.skipBtn.addEventListener("click", () => {
    if (game) game.skipWait = true;
  });
  ui.restartBtn.addEventListener("click", () => {
    const id = game?.diff.id || "normal";
    beginMatch(id);
  });
  $("btn-again").addEventListener("click", () => {
    const id = game?.diff.id || "normal";
    beginMatch(id);
  });
  $("btn-title").addEventListener("click", () => {
    cancelPending();
    tick += 1;
    game = null;
    hideEvents();
    show(ui.title);
    renderTop();
  });
  ui.curtainBtn.addEventListener("click", () => {
    if (!game) return;
    game.curtain = null;
    renderBoard();
  });
  ui.legalToggle.addEventListener("click", () => {
    if (!game) return;
    game.showLegal = !game.showLegal;
    renderBoard();
  });
}

function boot() {
  fillHowto();
  bind();
  renderTop();
  if (sessionStorage.getItem("jy-adult") === "1") show(ui.title);
  else show(ui.gate);

  const debug = new URLSearchParams(location.search).has("debug");
  if (debug) {
    window.__jiangye = {
      get game() {
        return game;
      },
      start: beginMatch,
      click: onCell,
      object() {
        ui.objectBtn.click();
      },
      closePopup() {
        $("btn-popup-close").click();
      },
      stop() {
        $("btn-stop").click();
      },
      offer(yes) {
        (yes ? $("btn-offer-yes") : $("btn-offer-no")).click();
      },
      tap() {
        $("btn-tap").click();
      },
      stopHoney() {
        $("btn-honey-stop").click();
      },
      redirect(follow) {
        (follow ? $("btn-redirect-follow") : $("btn-redirect-keep")).click();
      },
      forceCheat(fake = false) {
        if (!game) return;
        const stone = stealStone(game.board, WHITE);
        if (stone) openCheatWindow(stone, fake);
      },
      forceSpecial() {
        if (!game) return;
        game.followStreak = 3;
        maybeTempt();
      },
      forceOffer() {
        if (!game) return;
        game.diff = { ...game.diff, offerChance: 1 };
        maybeOffer();
      },
      forceTap() {
        if (!game) return;
        maybeTap(true);
      },
      forceHoney() {
        if (!game) return;
        game.honeySeen = false;
        game.diff = { ...game.diff, honeyOnce: true };
        maybeHoney(true);
      },
      forcePopup(kind = "warn") {
        if (!game) return;
        game.popup = true;
        paintPopup(kind);
        renderBoard();
      },
      forceEnd() {
        if (!game) return;
        endGame();
      },
      forceRedirect() {
        if (!game) return;
        const moves = legalMoves(game.board, WHITE);
        if (!moves.length) return;
        game.busy = false;
        game.turn = WHITE;
        game.diff = { ...game.diff, goodMoveEvery: 1 };
        game.lastGoodMoveHost = -99;
        game.hostMoves = Math.max(game.hostMoves, 3);
        const corner = moves.find((m) => (m.r === 0 || m.r === 7) && (m.c === 0 || m.c === 7));
        const pickMove = corner || moves[0];
        onCell(pickMove.r, pickMove.c);
      },
      snapshot() {
        if (!game) return null;
        const counts = countStones(game.board);
        return {
          counts,
          turn: game.turn,
          busy: game.busy,
          over: game.over,
          yields: game.yields,
          cheat: game.cheat,
          marked: game.marked,
          popup: game.popup,
          special: game.special,
          offer: game.offer,
          tap: game.tap,
          honeyOn: game.honeyOn,
          redirect: game.redirect,
          skipNextPlayer: game.skipNextPlayer,
          board: cloneBoard(game.board),
          line: game.line,
        };
      },
      settleTribute,
      DIFFICULTIES,
      legalMoves: () => (game ? legalMoves(game.board, WHITE) : []),
    };
  }
}

boot();
