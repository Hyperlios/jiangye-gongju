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
  seizeMany,
  settleTribute,
  stealStone,
} from "./ai.js";
import { HOWTO, pick } from "./dialogue.js";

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
  round: null,
  tribute: null,
  youCount: $("you-count"),
  hostCount: $("host-count"),
  turnHint: $("turn-hint"),
  diffLabel: $("diff-label"),
  objectBtn: $("btn-object"),
  skipBtn: $("btn-skip"),
  rejectBtn: $("btn-reject"),
  restartBtn: $("btn-restart"),
  offerBar: $("offer-bar"),
  special: $("special"),
  popup: $("popup"),
  curtainBtn: $("btn-curtain"),
  timer: $("timer"),
  timerFill: $("timer-fill"),
  legalToggle: $("legal-toggle"),
  soundBtn: $("btn-sound"),
  resultPortrait: $("result-portrait"),
  resultTitle: $("result-title"),
  resultBody: $("result-body"),
  resultLine: $("result-line"),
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

function setPortrait(kind) {
  const src = PORTRAIT[kind] || PORTRAIT.idle;
  ui.portrait.src = src;
  ui.portrait.alt = `绛夜·${kind === "tease" ? "指向你" : kind === "caught" ? "被抓住" : kind === "win" ? "得意" : "日常"}`;
  if (game) game.portrait = kind;
}

function say(text) {
  ui.line.textContent = text;
  if (game) game.line = text;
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

function cancelPending() {
  stopWorker();
  if (!game) return;
  if (game._cheatResolve) {
    game._cheatResolve();
    game._cheatResolve = null;
  }
  if (game._offerResolve) {
    game._offerResolve(false);
    game._offerResolve = null;
  }
  if (game._specialResolve) {
    game._specialResolve(false);
    game._specialResolve = null;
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
  const diff = DIFFICULTIES[diffId];
  return {
    diff,
    board: createBoard(),
    turn: BLACK,
    hostMoves: 0,
    yields: 0,
    followStreak: 0,
    proxyAccepted: false,
    skipNextPlayer: false,
    showLegal: !diff.hideLegal,
    marked: null,
    honey: null,
    cheat: null,
    popup: false,
    curtain: null,
    special: false,
    offer: false,
    busy: true,
    over: false,
    skipWait: false,
    portrait: "idle",
    line: "",
    lastFlips: [],
  };
}

function renderTop() {
  document.querySelectorAll(".round-num").forEach((el) => {
    el.textContent = String(store.round);
  });
  document.querySelectorAll(".tribute-num").forEach((el) => {
    el.textContent = String(store.tribute);
  });
  if (!game) return;
  const { black, white } = countStones(game.board);
  ui.youCount.textContent = String(white);
  ui.hostCount.textContent = String(black);
  ui.diffLabel.textContent = game.diff.name;
  ui.legalToggle.hidden = !game.diff.hideLegal;
  ui.legalToggle.textContent = game.showLegal ? "隐藏可下位置" : "显示可下位置";
}

function cellEl(r, c) {
  return ui.board.querySelector(`[data-r="${r}"][data-c="${c}"]`);
}

function renderBoard() {
  if (!game) return;
  const moves = game.turn === WHITE && !game.busy ? legalMoves(game.board, WHITE) : [];
  const legal = new Set(moves.map((m) => keyOf(m.r, m.c)));
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const el = cellEl(r, c);
      const v = game.board[r][c];
      el.className = "cell";
      el.disabled = game.busy || game.turn !== WHITE || game.over || game.special || game.popup || Boolean(game.cheat);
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
  ui.objectBtn.disabled = !game.cheat || game.popup || game.special || game.over;
  ui.objectBtn.classList.toggle("hot", Boolean(game.cheat) && !game.popup);
  ui.rejectBtn.hidden = false;
  ui.rejectBtn.disabled = !(game.offer || game.special || game.marked);
  ui.offerBar.hidden = !game.offer;
  ui.special.hidden = !game.special;
  ui.popup.hidden = !game.popup;
  ui.curtainBtn.hidden = !game.curtain;
  ui.timer.hidden = !game.cheat;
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
      if (game && game._cheatResolve) {
        game._cheatResolve();
        game._cheatResolve = null;
      }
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
      say(pick("fakeCatch"));
      beep(180, 0.16, "sawtooth", 0.05);
    } else {
      game.board[cheat.r][cheat.c] = WHITE;
      setPortrait("caught");
      say(pick("caught"));
      beep(620, 0.12);
    }
  } else if (!cheat.fake) {
    setPortrait("win");
    say(pick("cheatSuccess"));
    beep(240, 0.14);
  }
  renderBoard();
}

async function maybePopup() {
  if (!game || game.diff.popupChance <= 0) return;
  if (Math.random() > game.diff.popupChance) return;
  game.popup = true;
  $("popup-text").textContent = pick("popup");
  setPortrait("tease");
  say(pick("popup"));
  renderBoard();
  beep(420, 0.08);
}

async function maybeCurtain() {
  if (!game || game.diff.curtainChance <= 0) return;
  if (Math.random() > game.diff.curtainChance) return;
  const left = Math.random() < 0.5;
  game.curtain = left ? { from: 0, to: 3 } : { from: 4, to: 7 };
  say(pick("curtain"));
  renderBoard();
  const token = tick;
  sleep(2600).then(() => {
    if (token !== tick || !game) return;
    game.curtain = null;
    renderBoard();
  });
}

async function maybeTempt() {
  if (!game || game.diff.temptChance <= 0) return false;
  if (game.followStreak >= 3) {
    game.special = true;
    game.busy = true;
    setPortrait("tease");
    say(pick("special"));
    $("special-text").textContent = pick("special");
    renderBoard();
    const token = tick;
    const failed = await new Promise((resolve) => {
      game._specialResolve = resolve;
      sleep(4200).then(() => {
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
      say(pick("specialFail"));
      beep(160, 0.2, "sawtooth");
    } else {
      game.followStreak = 0;
      setPortrait("idle");
      say(pick("specialStop"));
    }
    if (game.turn === WHITE && !game.offer && !game.cheat) game.busy = false;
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
    say(pick("tempt"));
  }
  return false;
}

async function maybeOffer() {
  if (!game || game.diff.offerChance <= 0) return false;
  if (Math.random() > game.diff.offerChance) return false;
  if (!hasMove(game.board, WHITE)) return false;
  game.offer = true;
  game.busy = true;
  setPortrait("tease");
  say(pick("offer"));
  renderBoard();
  const token = tick;
  const accepted = await new Promise((resolve) => {
    game._offerResolve = resolve;
  });
  if (stale(token)) return true;
  game.offer = false;
  if (!accepted) {
    say(pick("offerNo"));
    if (game.turn === WHITE && !game.special && !game.cheat) game.busy = false;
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
    say(pick("offerYes"));
    beep(300, 0.1);
    renderBoard();
    await wait(700);
    if (stale(token)) return true;
  }
  return true;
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
  say(pick("cheatStart"));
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
    say(pick("passHost"));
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
  say(pick("hostMove"));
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
    say(pick("passPlayer"));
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
    say(pick("skip"));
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
  const specialHappened = await maybeTempt();
  if (stale(token) || game.over) return;
  if (specialHappened && isGameOver(game.board)) {
    endGame();
    return;
  }
  const offered = specialHappened ? false : await maybeOffer();
  if (stale(token) || game.over) return;
  if (offered) {
    if (isGameOver(game.board) || !hasMove(game.board, BLACK) && !hasMove(game.board, WHITE)) {
      if (isGameOver(game.board)) {
        endGame();
        return;
      }
    }
    if (stale(token)) return;
    await hostTurn();
    return;
  }

  game.busy = false;
  ui.turnHint.textContent = "轮到你落白子";
  if (!game.line || game.portrait === "idle") say(pick("idle"));
  renderBoard();
}

async function onCell(r, c) {
  if (!game || game.busy || game.turn !== WHITE || game.over) return;
  if (game.popup || game.special || game.offer || game.cheat) return;
  if (game.curtain && c >= game.curtain.from && c <= game.curtain.to) return;
  const played = applyMove(game.board, r, c, WHITE);
  if (!played) return;
  if (game.cheat) resolveCheat(false);
  game.busy = true;
  game.board = played.board;
  game.lastFlips = played.flips;
  const followed = game.marked && game.marked.r === r && game.marked.c === c;
  if (followed) {
    game.yields += 1;
    game.followStreak += 1;
    setPortrait("tease");
    say(pick("follow"));
  } else {
    if (game.marked) say(pick("resist"));
    game.followStreak = 0;
    const mine = evaluateLite(game.board);
    say(mine > 0 ? pick("playerGood") : pick("playerBad"));
    setPortrait("idle");
  }
  game.marked = null;
  beep(480, 0.07);
  renderBoard();
  const token = tick;
  await wait(320);
  if (stale(token)) return;
  if (isGameOver(game.board)) {
    endGame();
    return;
  }
  await hostTurn();
}

function evaluateLite(board) {
  const { black, white } = countStones(board);
  return white - black;
}

function endGame() {
  if (!game || game.over) return;
  game.over = true;
  game.busy = true;
  game.cheat = null;
  game.popup = false;
  game.special = false;
  game.offer = false;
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
    <p>白子 ${white}　黑子 ${black}　屈服 ${game.yields} 次</p>
    <p>基础贡额 ${bill.base} 点（子差 ${bill.diff} × ${game.diff.pointsPerStone}）</p>
    <p>屈服加成 ${bill.yieldBonus} 点</p>
    <p>代下加成 ${bill.proxyBonus} 点${game.proxyAccepted ? "（曾交给她，且你落败时加五成）" : ""}</p>
    <p class="sum">本局虚拟点数 ${bill.total}</p>
    <p>累计虚拟点数 ${store.tribute}</p>
    <p class="note">以上全部是虚拟点数，不会产生任何真实收付。</p>
  `;
  store.round = store.round + 1;
  show(ui.result);
  renderTop();
}

async function beginMatch(diffId) {
  cancelPending();
  tick += 1;
  game = freshGame(diffId);
  show(ui.play);
  setPortrait("idle");
  say(pick("greet"));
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
  $("btn-howto").addEventListener("click", () => {
    ui.howto.hidden = false;
  });
  $("btn-howto-close").addEventListener("click", () => {
    ui.howto.hidden = true;
  });
  ui.soundBtn.addEventListener("click", () => {
    store.sound = !store.sound;
    ui.soundBtn.textContent = store.sound ? "声 ON" : "声 OFF";
    if (store.sound) beep(520, 0.06);
  });
  ui.objectBtn.addEventListener("click", () => {
    if (!game || !game.cheat) return;
    if (game.popup) {
      say("先把挡住棋盘的窗关掉，才能提出异议。");
      return;
    }
    resolveCheat(true);
    if (game._cheatResolve) {
      game._cheatResolve();
      game._cheatResolve = null;
    }
  });
  $("btn-popup-close").addEventListener("click", () => {
    if (!game) return;
    game.popup = false;
    renderBoard();
  });
  $("btn-stop").addEventListener("click", () => {
    if (!game || !game.special) return;
    if (game._specialResolve) {
      game._specialResolve(false);
      game._specialResolve = null;
    }
  });
  $("btn-offer-yes").addEventListener("click", () => {
    if (game && game._offerResolve) {
      game._offerResolve(true);
      game._offerResolve = null;
    }
  });
  $("btn-offer-no").addEventListener("click", () => {
    if (game && game._offerResolve) {
      game._offerResolve(false);
      game._offerResolve = null;
    }
  });
  ui.rejectBtn.addEventListener("click", () => {
    if (!game) return;
    if (game.special && game._specialResolve) {
      game._specialResolve(false);
      game._specialResolve = null;
    } else if (game.offer && game._offerResolve) {
      game._offerResolve(false);
      game._offerResolve = null;
    } else if (game.marked && !game.busy && game.turn === WHITE) {
      game.marked = null;
      game.followStreak = 0;
      setPortrait("idle");
      say(pick("resist"));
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
  ui.soundBtn.textContent = store.sound ? "声 ON" : "声 OFF";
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
          skipNextPlayer: game.skipNextPlayer,
          board: cloneBoard(game.board),
        };
      },
      settleTribute,
      DIFFICULTIES,
      legalMoves: () => (game ? legalMoves(game.board, WHITE) : []),
    };
  }
}

boot();
