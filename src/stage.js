// 只管「怎么演」：立绘、打字机、数字滚动、账目条。不碰棋局逻辑。
import { formatYuan } from "./bill.js";
import { CLIPS, createClip, live, makeVideo } from "./live.js";

const calm = () =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 换掉类名再加回去，让同一个动画能重新播。 */
export function replay(el, name) {
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
}

/* ---------- 立绘：循环短片；放不了就退回三层叠图 + 眨眼 + 对口型，都带呼吸和视差 ---------- */

const sheet = (name) => ({
  base: `assets/host-${name}.jpg`,
  blink: `assets/host-${name}-blink.jpg`,
  talk: `assets/host-${name}-talk.jpg`,
});

/** 每个表情一组同尺寸、像素对齐的图。被抓也不脸红：用伸手逼近那张，靠暗红一闪和震动区分。 */
export const SPRITES = {
  idle: sheet("idle"),
  tease: sheet("tease"),
  win: sheet("win"),
  caught: sheet("tease"),
};

/** 眨眼（毫秒）：隔多久一次、闭上、停住、睁开，以及补眨一下的概率。 */
export const BLINK = { min: 2600, max: 5400, close: 60, hold: 85, open: 75, twice: 0.2, gap: 120 };
/** 对口型：说话时每隔这么久在张嘴和闭嘴之间换一次。 */
export const LIP = { min: 120, max: 170 };

const loaded = new Map();

/** 先用 Image() 把图拉下来并解码好，之后只改透明度，不再换 src。 */
export function preload(paths) {
  return Promise.all(
    paths.map((path) => {
      if (!loaded.has(path)) {
        const img = new Image();
        img.src = path;
        loaded.set(path, img.decode ? img.decode().catch(() => {}) : Promise.resolve());
      }
      return loaded.get(path);
    }),
  );
}

/** 换姿势（毫秒）：先压暗，暗到底的那一刻硬切，再亮起来。加起来 95，看着是一次红黑闪。 */
export const CUT = { dark: 45, rise: 50 };

/**
 * 换姿势的状态机，不碰 DOM。show 是硬切，dim 是压暗或亮起。
 * 任何时刻只有一个姿势是可见的：四张立绘姿势对不上，淡入淡出会叠出两张脸。
 */
export function createCut({ show, dim, later = setTimeout }) {
  let shown = "";
  let next = "";
  let busy = false;
  let again = false;
  const settle = () => {
    shown = next;
    again = false;
    show(shown);
    dim(false);
    later(() => {
      busy = false;
      if (next !== shown || again) start();
    }, CUT.rise);
  };
  const start = () => {
    busy = true;
    dim(true);
    later(settle, CUT.dark);
  };
  return {
    get shown() {
      return shown;
    },
    /** 第一张直接亮出来；之后的都走闪切，闪到一半又换人就以最后一个为准。 */
    to(kind) {
      next = kind;
      if (!shown) {
        shown = kind;
        show(kind);
      } else if (!busy && next !== shown) start();
    },
    /** 姿势没变、但静图要换成短片（或者换回来）：两边构图有出入，也走一次闪切。 */
    refresh() {
      if (!shown) return;
      if (busy) again = true;
      else start();
    },
  };
}

/**
 * 一张脸的状态机，不碰 DOM。paint 收到 { shut, open }：
 * 眼睛闭着的时候嘴一定是合上的，两张差分永远不会同时压在脸上。
 */
export function createFace({ paint, later = setTimeout, cancel = clearTimeout, rng = Math.random }) {
  let awake = false;
  let voiced = false;
  let shut = false;
  let open = false;
  let blinkTimer = 0;
  let lipTimer = 0;
  let last = "";
  const between = ({ min, max }) => min + (max - min) * rng();
  const draw = () => {
    const next = { shut, open: open && !shut };
    const key = `${next.shut}${next.open}`;
    if (key === last) return;
    last = key;
    paint(next);
  };
  const blink = (again) => {
    shut = true;
    draw();
    blinkTimer = later(() => {
      shut = false;
      draw();
      const more = again && rng() < BLINK.twice;
      blinkTimer = later(() => (more ? blink(false) : rest()), BLINK.open + (more ? BLINK.gap : 0));
    }, BLINK.close + BLINK.hold);
  };
  const rest = () => {
    blinkTimer = later(() => blink(true), between(BLINK));
  };
  const flap = () => {
    open = !open;
    draw();
    lipTimer = later(flap, between(LIP));
  };
  const face = {
    get shut() {
      return shut;
    },
    get open() {
      return open && !shut;
    },
    get voiced() {
      return voiced;
    },
    start() {
      if (awake) return;
      awake = true;
      draw();
      rest();
    },
    stop() {
      face.voice(false);
      awake = false;
      cancel(blinkTimer);
      shut = false;
      draw();
    },
    /** 有声音就开合，停顿和说完立刻合上。 */
    voice(on) {
      if (on && !awake) return;
      if (voiced === on) return;
      voiced = on;
      cancel(lipTimer);
      open = false;
      if (on) flap();
      else draw();
    },
  };
  return face;
}

/**
 * 在 el 里搭一套立绘：.tilt（视差）> .rig（呼吸）> 每个表情一个 .mood > base / talk / blink 三层。
 * 三层都是绝对定位同一尺寸，之后只切类名。
 * 短片叠在所有 .mood 上面，不透明、没有淡入，同一时刻最多露一支；露着的时候底下的脸不眨眼。
 */
export function createStage(el, kinds) {
  const tilt = document.createElement("div");
  const rig = document.createElement("div");
  tilt.className = "tilt";
  rig.className = "rig";
  for (const kind of kinds) {
    const mood = document.createElement("div");
    mood.className = "mood";
    mood.dataset.kind = kind;
    for (const layer of ["base", "talk", "blink"]) {
      const src = SPRITES[kind][layer];
      if (!src) continue;
      const img = document.createElement("img");
      img.className = layer;
      img.alt = "";
      img.draggable = false;
      img.decoding = "sync";
      img.src = src;
      mood.append(img);
    }
    rig.append(mood);
  }
  const reel = new Map();
  for (const kind of kinds) {
    const src = CLIPS[kind];
    if (reel.has(src)) continue;
    const video = makeVideo(src, SPRITES[kind].base);
    video.dataset.kind = kind;
    reel.set(src, createClip(video, () => turned(src)));
    rig.append(video);
  }
  tilt.append(rig);
  const veil = document.createElement("div");
  veil.className = "cut";
  el.replaceChildren(tilt, veil);
  const cut = createCut({
    show: (kind) => {
      for (const mood of rig.querySelectorAll(".mood")) mood.classList.toggle("on", mood.dataset.kind === kind);
      paint(kind);
      rest();
    },
    dim: (on) => el.classList.toggle("dim", on),
  });
  const face = createFace({
    paint({ shut, open }) {
      rig.classList.toggle("shut", shut);
      rig.classList.toggle("speak", open);
    },
  });
  let awake = false;
  /** 现在该放哪一支。没露面、开关关着就是没有。 */
  const due = () => (awake && live.on ? reel.get(CLIPS[stage.kind]) : undefined);
  /** 只在硬切的那一刻（或者整屏藏着）决定露短片还是露静图。 */
  function paint(kind = cut.shown) {
    const clip = reel.get(CLIPS[kind]);
    const rolling = awake && live.on && clip.ready;
    for (const other of reel.values()) other.video.classList.toggle("on", rolling && other === clip);
    el.classList.toggle("rolling", rolling);
    if (awake && !rolling && !calm()) face.start();
    else face.stop();
  }
  function rest() {
    const clip = due();
    for (const other of reel.values()) if (other !== clip) other.stop();
  }
  /** 一支片子走起来了或者停了。闲坐那支和静图对得上，直接换；别的走闪切。 */
  function turned(src) {
    if (!awake || src !== CLIPS[cut.shown]) return;
    if (src === CLIPS.idle) paint();
    else cut.refresh();
    if (reel.get(src).ready) for (const other of reel.values()) other.warm();
  }
  const stage = {
    el,
    tilt,
    face,
    kind: "",
    set(kind) {
      const next = kinds.includes(kind) ? kind : kinds[0];
      if (stage.kind === next) return false;
      stage.kind = next;
      // 先让下一支走起来，压暗的工夫它就能接上。
      due()?.play();
      cut.to(next);
      return true;
    },
    voice: (on) => face.voice(on && !calm()),
    /** 这一屏露出来了才放片子、才眨眼；开了「减少动态效果」就是一张不动的图。 */
    start() {
      awake = true;
      paint();
      due()?.play();
    },
    stop() {
      awake = false;
      paint();
      rest();
    },
  };
  live.watch(() => {
    if (!awake) return;
    due()?.play();
    cut.refresh();
  });
  stage.set(kinds[0]);
  return stage;
}

/** 视差的上限：最多转 3.2 度、挪 8 像素，松手后慢慢回正。 */
export const TILT = { deg: 3.2, px: 8, ease: 140, gyro: 22 };

const clamp = (value) => Math.max(-1, Math.min(1, value));

/** 指针位置换成 -1…1。画面正中是 0。 */
export const aimAt = (x, y, width, height) => ({
  x: clamp((x / width) * 2 - 1),
  y: clamp((y / height) * 2 - 1),
});

/** 带阻尼地靠近目标，和帧率无关，不会冲过头。 */
export const damp = (from, to, dt, ease = TILT.ease) => from + (to - from) * (1 - Math.exp(-dt / ease));

export const tiltTransform = ({ x, y }) =>
  `perspective(1100px) rotateX(${(-y * TILT.deg).toFixed(3)}deg) rotateY(${(x * TILT.deg).toFixed(3)}deg) ` +
  `translate3d(${(x * TILT.px).toFixed(2)}px, ${(y * TILT.px).toFixed(2)}px, 0)`;

/** 鼠标、手指、陀螺仪共用一套目标值，只驱动正在露面的那一屏。 */
export function createTilt(current) {
  const aim = { x: 0, y: 0 };
  const now = { x: 0, y: 0 };
  let frame = 0;
  let last = 0;
  let level = null;
  const paint = () => {
    const stage = current();
    if (stage) stage.tilt.style.transform = now.x || now.y ? tiltTransform(now) : "";
  };
  const run = (time) => {
    const dt = Math.min(64, last ? time - last : 16);
    last = time;
    now.x = damp(now.x, aim.x, dt);
    now.y = damp(now.y, aim.y, dt);
    const still = Math.abs(now.x - aim.x) < 0.002 && Math.abs(now.y - aim.y) < 0.002;
    if (still) Object.assign(now, aim);
    paint();
    frame = still ? 0 : requestAnimationFrame(run);
  };
  const go = (x, y) => {
    if (calm()) {
      if (now.x || now.y) {
        Object.assign(now, { x: 0, y: 0 });
        paint();
      }
      return;
    }
    aim.x = x;
    aim.y = y;
    if (frame) return;
    last = 0;
    frame = requestAnimationFrame(run);
  };
  const follow = (event) => {
    const to = aimAt(event.clientX, event.clientY, innerWidth, innerHeight);
    go(to.x, to.y);
  };
  const back = () => go(0, 0);
  addEventListener("pointerdown", follow, { passive: true });
  addEventListener("pointermove", follow, { passive: true });
  addEventListener("pointercancel", back, { passive: true });
  addEventListener("pointerup", (event) => event.pointerType !== "mouse" && back(), { passive: true });
  document.documentElement.addEventListener("pointerleave", back);
  addEventListener("blur", back);
  // 能直接读到陀螺仪的手机才用；要弹授权框的不弹，手指拖动一样有效。
  addEventListener("deviceorientation", (event) => {
    if (event.gamma === null || event.beta === null) return;
    level ??= { x: event.gamma, y: event.beta };
    level.x = damp(level.x, event.gamma, 16, 4000);
    level.y = damp(level.y, event.beta, 16, 4000);
    go(clamp((event.gamma - level.x) / TILT.gyro), clamp((event.beta - level.y) / TILT.gyro));
  });
  return { go, aim, now, paint };
}

/** 逐字的快慢（毫秒）：平常一个字、逗号、句末。慢到看得清她在动嘴。 */
export const TYPE = { char: 42, comma: 90, stop: 210 };

/** 逐字显示。先把整句排好版再点亮，换行不会跳。点一下立刻说完。onVoice 告诉立绘此刻有没有声音。 */
export function createTypewriter(el, live, onVoice = () => {}) {
  let timer = 0;
  let chars = [];
  let at = 0;

  const finish = () => {
    clearTimeout(timer);
    chars.forEach((span) => span.classList.add("on"));
    at = chars.length;
    onVoice(false);
  };

  const step = () => {
    if (at >= chars.length) {
      onVoice(false);
      return;
    }
    const span = chars[at];
    span.classList.add("on");
    at += 1;
    const mark = span.textContent;
    const stop = /[。？！…]/.test(mark);
    const comma = /[，、：；\s“”「」]/.test(mark);
    onVoice(!stop && !comma);
    const pause = stop ? TYPE.stop : comma ? TYPE.comma : TYPE.char;
    timer = setTimeout(step, pause);
  };

  return {
    say(text) {
      clearTimeout(timer);
      live.textContent = text;
      el.replaceChildren(
        ...[...text].map((char) => {
          const span = document.createElement("span");
          span.textContent = char;
          return span;
        }),
      );
      chars = [...el.children];
      at = 0;
      if (calm()) finish();
      else step();
    },
    finish,
  };
}

/** 金额滚上去，而不是直接换掉。 */
export function rollTo(el, value, { from = Number(el.dataset.value || 0), ms = 620 } = {}) {
  el.dataset.value = String(value);
  if (calm() || value === from) {
    el.textContent = formatYuan(value);
    return;
  }
  const start = performance.now();
  const run = (now) => {
    if (el.dataset.value !== String(value)) return;
    const t = Math.min(1, Math.max(0, (now - start) / ms));
    const eased = 1 - (1 - t) ** 3;
    el.textContent = formatYuan(from + (value - from) * eased);
    if (t < 1) requestAnimationFrame(run);
  };
  requestAnimationFrame(run);
  replay(el, "bump");
}

/** 一条划出记录：只有名目和数字，没有任何解释。 */
export function billRow({ reason, count = 1, amount }) {
  const row = document.createElement("li");
  const name = document.createElement("span");
  name.textContent = count > 1 ? `${reason} ×${count}` : reason;
  const price = document.createElement("b");
  price.className = "num";
  price.textContent = formatYuan(-amount);
  row.append(name, price);
  return row;
}

/**
 * 突脸表：哪一刻、用哪张立绘、对准哪里、停多久、喊哪一池短句。
 * rank 高的可以打断低的；同级或更低的在画面还占着的时候直接丢掉，不排队。
 */
export const FLASHES = {
  steal: { art: "tease", shot: "eyes", pool: "flashSteal", ms: 860, rank: 2 },
  smear: { art: "win", shot: "eyes", pool: "flashSmear", ms: 1050, rank: 4, heavy: true },
  forbid: { art: "tease", shot: "point", pool: "flashForbid", ms: 920, rank: 3, heavy: true },
  fake: { art: "idle", shot: "face", pool: "flashFake", ms: 780, rank: 2 },
  reject: { art: "tease", shot: "face", pool: "flashReject", ms: 820, rank: 3 },
  /** 拒付她的账单：手指直接戳到眼前。 */
  refuse: { art: "tease", shot: "point", pool: "flashRefuse", ms: 960, rank: 4, heavy: true },
  dare: { art: "idle", shot: "face", pool: "flashDare", ms: 860, rank: 2 },
  death: { art: "win", shot: "smirk", pool: "flashDeath", ms: 1100, rank: 5, heavy: true },
  gift: { art: "win", shot: "smirk", pool: "flashGift", ms: 960, rank: 4, heavy: true },
  coward: { art: "idle", shot: "above", pool: "flashCoward", ms: 760, rank: 2 },
  warn: { art: "idle", shot: "eyes", pool: "flashWarn", ms: 860, rank: 3 },
  allin: { art: "win", shot: "smirk", pool: "flashAllin", ms: 1050, rank: 5, heavy: true },
  empty: { art: "win", shot: "throne", pool: "flashEmpty", ms: 1100, rank: 5, heavy: true },
  /** 没接电话：盖过正在喊的别的话。 */
  call: { art: "win", shot: "face", pool: "flashCall", ms: 1100, rank: 6, heavy: true },
  /** 交出退出键：这句长，要让人读完。 */
  key: { art: "idle", shot: "above", pool: "keyLock", ms: 2800, rank: 7, heavy: true },
  /** 锁定的一种：不点就不退。 */
  final: { art: "win", shot: "throne", pool: "flashFinal", lock: true, rank: 9, heavy: true },
};

/**
 * 突脸的状态机，不碰 DOM：idle → flash（到点自己退）或 idle → lock（必须 release）。
 * enter / leave 由外面决定怎么画，later / cancel 默认就是计时器，测试里可以换成假的。
 */
export function createFlash({ enter, leave, later = setTimeout, cancel = clearTimeout }) {
  let current = null;
  let timer = 0;
  let waiters = [];
  const finish = () => {
    if (!current) return;
    cancel(timer);
    current = null;
    leave();
    const done = waiters;
    waiters = [];
    done.forEach((fn) => fn());
  };
  return {
    counts: {},
    get state() {
      return !current ? "idle" : current.lock ? "lock" : "flash";
    },
    get name() {
      return current ? current.name : "";
    },
    /** 触发一次。返回 false 表示画面被更要紧的一张占着，这次不出。 */
    hit(name) {
      const spec = FLASHES[name];
      if (!spec) throw new Error(`没有这种突脸：${name}`);
      if (current && (current.lock || current.rank >= spec.rank)) return false;
      cancel(timer);
      current = { ...spec, name };
      this.counts[name] = (this.counts[name] || 0) + 1;
      enter(current);
      if (!spec.lock) timer = later(finish, spec.ms);
      return true;
    },
    /** 只对锁定的有效：点了才退。 */
    release() {
      if (!current || !current.lock) return false;
      finish();
      return true;
    },
    /** 换局、回标题时强制清场。 */
    clear: finish,
    /** 等画面退干净再递单子，两层文字就不会叠在一起。 */
    idle: () => (current ? new Promise((resolve) => waiters.push(resolve)) : Promise.resolve()),
  };
}
