import { phase2 } from "./phase2-copy.js";
import { createProgress } from "./games/phase2.js";
import { mountPopups, mountRehab } from "./views/timed.js";
import { mountScratch } from "./views/scratch.js";
import { mountCasino } from "./views/casino.js";
import { mountFortune } from "./views/fortune.js";
import { mountAbyss } from "./views/abyss.js";
import { formatYuan, rankFor } from "./bill.js";
import { galleryItem } from "./gallery.js";
import { CARDS, HUB_LINES, TABS } from "./hublines.js";
import { live, mountLoop } from "./live.js";
import { createTypewriter } from "./stage.js";
import { createDialogs, createSheet } from "./views/dialogs.js";
import { any, button, h, put, icon, pause } from "./views/dom.js";
import { mountGallery } from "./views/gallery.js";
import { openLook } from "./views/look.js";
import { mountMindgame } from "./views/mindgame.js";
import { mountMonopoly } from "./views/monopoly.js";
import { mountReimburse } from "./views/reimburse.js";
import { mountRush } from "./views/rush.js";

const $ = (id) => document.getElementById(id);

const mounts = { popups: mountPopups, scratch: mountScratch, casino: mountCasino, rehab: mountRehab,
  fortune: mountFortune, abyss: mountAbyss };
const ROOMS = {
  ...Object.fromEntries(phase2.hubCards.map(({ id, name }) => [id, { title: name, mount: mounts[id] }])),
  reimburse: { title: "日常报销", mount: mountReimburse },
  gallery: { title: "私密相册", mount: mountGallery },
  rush: { title: "60 秒倒数", mount: mountRush },
  mindgame: { title: "绛夜猜心", mount: mountMindgame },
  monopoly: { title: "迷你大富翁", mount: mountMonopoly },
};
const CHESS = ["gomoku", "othello"];
const TOAST_MS = 2600;
const FACES = {
  idle: "assets/host-idle.jpg",
  tease: "assets/host-tease.jpg",
  win: "assets/host-win.jpg",
  gaze: "assets/gallery/gallery-closeup-gaze.jpg",
};

/** 大厅一进门她说哪一句：没钱、欠债优先戳，其次才看是不是回头客。 */
export function hubLine({ balance, debt }, returning, pick = any) {
  if (balance <= 0) return pick(HUB_LINES.broke);
  if (debt > 0) return pick(HUB_LINES.debt);
  return pick(returning ? HUB_LINES.returning : HUB_LINES.first);
}

const snapItem = (state) => galleryItem(state.snapImage) ?? galleryItem("heels");

/** 余额胶囊：正的暗金，透支深红，写法一样。 */
const purseText = (balance) => (balance < 0 ? `透支 ${formatYuan(-balance)}` : formatYuan(balance));

/**
 * 大厅和每个房间的路由。
 * 棋局还归 game.js 管，这里只负责把人送过去（chess）和接回来（open）。
 */
export function createHub({ economy, api, sfx, returning, show, chess, voice = () => {} }) {
  const progress = createProgress(localStorage);
  const hub = $("hub");
  const room = $("room");
  const body = $("room-body");
  const grid = $("hub-grid");
  const typer = createTypewriter($("hub-line"), $("hub-live"), voice);
  const sheet = createSheet($("hub-dialog"), $("hub-slip"));
  const dialogs = createDialogs({ sheet, economy, api, sfx, go, toast });
  let unmount = null;
  let unsnap = null;
  let snapOn = "";
  let visit = 0;
  let tab = "all";
  let toastTimer = 0;
  let faceTimer = 0;
  let faceDone = null;

  function toast(text) {
    const el = $("hub-toast");
    clearTimeout(toastTimer);
    el.textContent = text;
    el.hidden = false;
    el.classList.remove("in");
    void el.offsetWidth;
    el.classList.add("in");
    toastTimer = setTimeout(() => (el.hidden = true), TOAST_MS);
  }

  function dropFace() {
    clearTimeout(faceTimer);
    $("hub-flash").hidden = true;
    faceDone?.();
    faceDone = null;
  }

  /** 突脸：整张硬切上来，到点硬切走，中间不叠图。 */
  function face({ art = "tease", line = "", ms = 900 }) {
    dropFace();
    $("hub-flash-art").src = FACES[art];
    $("hub-flash-line").textContent = line;
    $("hub-flash").hidden = false;
    sfx.slam(true);
    return new Promise((resolve) => {
      faceDone = resolve;
      faceTimer = setTimeout(dropFace, ms);
    });
  }

  /** 先停掉房间里的东西，再收弹层。顺序反了，房间会以为玩家点了“关上”。 */
  function clear() {
    visit += 1;
    clearTimeout(toastTimer);
    $("hub-toast").hidden = true;
    unmount?.();
    unmount = null;
    body.replaceChildren();
    sheet.close();
    dropFace();
    snapClip(null);
  }

  /** 首页那张拍立得：有动态版就循环放，离开大厅就停。 */
  function snapClip(item) {
    const src = item?.video ?? "";
    if (src === snapOn) return;
    snapOn = src;
    unsnap?.();
    unsnap = src ? mountLoop($("snap-frame"), { src, poster: item.src }) : null;
  }

  function paintLive() {
    $("btn-live").textContent = `动态立绘 ${live.on ? "开" : "关"}`;
    $("btn-live").setAttribute("aria-pressed", String(live.on));
    $("btn-live").disabled = live.barred;
    document.documentElement.classList.toggle("still", !live.on);
  }

  function enter(id) {
    clear();
    const mine = visit;
    const alive = () => mine === visit;
    room.dataset.room = id;
    $("room-title").textContent = ROOMS[id].title;
    show(room);
    paint();
    unmount = ROOMS[id].mount(body, {
      progress,
      economy,
      dialogs,
      sfx,
      alive,
      go,
      toast,
      face,
      home: open,
      wait: pause,
      say: (el, text) => {
        el.textContent = text;
        el.classList.remove("said");
        void el.offsetWidth;
        el.classList.add("said");
      },
      pay(amount, reason) {
        const event = economy.charge({ amount, reason, source: id });
        sfx.confirm();
        sfx.drain(amount);
        return event;
      },
    });
  }

  function open() {
    clear();
    show(hub);
    paint();
    typer.say(hubLine(economy.state, returning()));
  }

  async function go(route) {
    sfx.click();
    if (route === "hub") return open();
    if (ROOMS[route]) return enter(route);
    if (CHESS.includes(route)) {
      clear();
      return chess(route);
    }
    await dialogs[route]?.();
  }

  function paint() {
    const state = economy.state;
    const { rank } = rankFor(state.totalTribute);
    const poor = state.balance <= 0;
    for (const el of document.querySelectorAll("[data-purse]")) {
      el.textContent = purseText(state.balance);
      el.closest(".purse")?.classList.toggle("red", poor);
    }
    for (const el of document.querySelectorAll("[data-hub-rank]")) el.textContent = rank.name ?? rank;
    $("hub-total").textContent = formatYuan(state.totalTribute);
    $("hub-today").textContent = formatYuan(state.todayTribute);
    $("room-today").textContent = formatYuan(state.todayTribute);
    $("hub-debt").textContent = state.debt ? `欠 ${formatYuan(state.debt)}` : "没有欠债";
    $("hub-debt").classList.toggle("red", state.debt > 0);
    $("hub-record").textContent = state.rounds ? `${state.rounds} 局 ${state.wins} 胜` : "一局没开";
    const snap = snapItem(state);
    const art = $("snap-art");
    if (!art.src.endsWith(snap.src)) art.src = snap.src;
    $("snap-frame").classList.toggle("has-live", Boolean(snap.video));
    if (!hub.hidden) snapClip(snap);
    $("snap-name").textContent = snap.title;
    const profile = progress.state;
    const badges = {
      scratch: `相册 ${state.unlockedGallery.length}/11`,
      fortune: `签文 ${profile.collected.length}/16`,
      rehab: `最佳 ${profile.best.toFixed(1)} 秒`,
      abyss: profile.report ? "病历已归档" : "十门问诊",
      popups: "30 秒挑战", casino: "双玩法",
    };
    for (const badge of grid.querySelectorAll("[data-badge]")) badge.textContent = badges[badge.dataset.badge];
    grid.querySelector('[data-go="checkin"]')?.classList.toggle("fresh", economy.canCheckin());
  }

  function card({ id, name, sub, pain, wide, art, at, icon: glyph }) {
    return h("button", { class: `card${wide ? " wide" : ""}`, type: "button", "data-go": id },
      art ? h("img", { src: art, alt: "", loading: "lazy", style: at ? `object-position:${at}` : null }) : null,
      h("span", { class: "card-icon", "aria-hidden": "true" }, icon(glyph)),
      h("span", { class: "card-text" }, h("strong", {}, name), h("small", {}, sub), mounts[id] && h("span", { "data-badge": id })),
      h("span", { class: "pain", role: "img", "aria-label": `榨金指数 ${pain}，满格 5` },
        h("em", {}, "榨金指数"), [1, 2, 3, 4, 5].map((n) => h("i", { class: n <= pain ? "on" : "" }))));
  }

  function renderGrid() {
    grid.dataset.tab = tab;
    put(grid, ...CARDS.filter((item) => tab === "all" || item.tab === tab).map(card));
    for (const el of $("hub-tabs").children) el.setAttribute("aria-pressed", String(el.dataset.tab === tab));
    paint();
  }

  $("hub-tabs").append(...TABS.map(({ id, name }) => h("button", { type: "button", "data-tab": id, onclick: () => {
    tab = id;
    sfx.click();
    renderGrid();
  } }, name)));
  for (const el of [hub, room]) {
    el.addEventListener("click", (event) => {
      const target = event.target.closest("[data-go]");
      if (target) go(target.dataset.go);
    });
  }
  $("btn-snap").addEventListener("click", () => {
    sfx.click();
    openLook(snapItem(economy.state), { dialogs, foot: button("去翻相册", () => go("gallery"), "solid") });
  });
  $("btn-live").addEventListener("click", () => {
    sfx.click();
    live.set(!live.on);
  });
  live.watch(paintLive);
  paintLive();
  $("btn-play-now").addEventListener("click", () => {
    sfx.click();
    $("hub-tabs").querySelector('[data-tab="game"]').click();
    $("hub-tabs").scrollIntoView({ behavior: "smooth", block: "start" });
  });
  $("room-escape").addEventListener("click", open);
  economy.on((event) => {
    paint();
    if (event.unlocked?.length && event.source !== "gallery") {
      const names = event.unlocked.map((id) => `「${galleryItem(id)?.title ?? id}」`).join("");
      toast(`相册亮了一张：${names}`);
    }
  });
  renderGrid();

  return { open, go, clear, paint, dialogs, toast, hush: () => typer.finish() };
}
