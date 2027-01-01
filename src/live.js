// 会动的立绘和相册短片：开关、播放、坏了怎么退回静图。画在哪、什么时候换姿势由 stage.js 管。

export const LIVE_KEY = "jy-live";

const clip = (name) => `assets/video/host-${name}.mp4`;
/** 每个表情放哪一支。被抓和逼近共用一支，和静图一致。 */
export const CLIPS = { idle: clip("idle"), tease: clip("tease"), win: clip("win"), caught: clip("tease") };

/**
 * 「动态立绘」的开关。默认开，存在本机；系统开了「减少动态效果」就一律当作关。
 * storage 是取存储的函数：无痕模式里光是碰一下 localStorage 都可能抛错。
 */
export function createLive({ storage = () => null, motion = null } = {}) {
  const listeners = new Set();
  let wanted = true;
  try {
    wanted = storage()?.getItem(LIVE_KEY) !== "off";
  } catch {
    /* 读不到就按默认 */
  }
  const emit = () => listeners.forEach((fn) => fn());
  motion?.addEventListener?.("change", emit);
  return {
    /** 系统不让动，开关按了也没用。 */
    get barred() {
      return Boolean(motion?.matches);
    },
    get on() {
      return wanted && !motion?.matches;
    },
    set(next) {
      wanted = Boolean(next);
      try {
        storage()?.setItem(LIVE_KEY, wanted ? "on" : "off");
      } catch {
        /* 存不进去就只管这一次 */
      }
      emit();
    },
    watch(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

export const live = createLive({
  storage: () => localStorage,
  motion: typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null,
});

/** 静音、循环、行内播放。地址等第一次要播的时候才给，没露面的屏不去拉片子。 */
export function makeVideo(src, poster) {
  const video = document.createElement("video");
  video.className = "clip";
  video.dataset.src = src;
  video.poster = poster;
  video.preload = "metadata";
  video.loop = true;
  // 属性和特性都要写：只写属性，脚本造出来的视频不算静音，会被拦。
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.disablePictureInPicture = true;
  video.tabIndex = -1;
  video.setAttribute("aria-hidden", "true");
  return video;
}

/**
 * 一支短片的状态：ready 为真才许露出来，真的在走画面了才算。
 * 被拦、加载失败、停掉都会变回假，底下的静图一直在，不会黑。加载失败的这次打开就不再试。
 */
export function createClip(video, onchange = () => {}) {
  let wanted = false;
  let ready = false;
  let dead = false;
  const turn = (next) => {
    if (ready === next) return;
    ready = next;
    onchange(ready);
  };
  const load = () => {
    if (!video.src) video.src = video.dataset.src;
  };
  video.addEventListener("playing", () => turn(wanted));
  video.addEventListener("error", () => {
    dead = true;
    turn(false);
  });
  return {
    video,
    get ready() {
      return ready;
    },
    /** 先把片子拉下来，换姿势的时候就能直接接上。 */
    warm() {
      if (dead) return;
      video.preload = "auto";
      load();
    },
    play() {
      if (dead) return;
      wanted = true;
      video.autoplay = true;
      load();
      // 被浏览器拦下就安静地留在静图；刚叫停又来的那种中断不算失败。
      video.play()?.catch((error) => error?.name !== "AbortError" && turn(false));
    },
    stop() {
      if (!wanted) return;
      wanted = false;
      video.autoplay = false;
      video.pause();
      if (video.currentTime) video.currentTime = 0;
      turn(false);
    },
  };
}

/**
 * 相框里的单支循环：图在底下，片子走起来了才盖上去。开关变了跟着停、跟着放。
 * 返回 dispose，画面撤走时要叫一次。
 */
export function mountLoop(frame, { src, poster }) {
  const video = makeVideo(src, poster);
  const loop = createClip(video, (ready) => {
    video.classList.toggle("on", ready);
    frame.classList.toggle("rolling", ready);
  });
  frame.append(video);
  const sync = () => (live.on ? loop.play() : loop.stop());
  const off = live.watch(sync);
  sync();
  return () => {
    off();
    loop.stop();
    video.remove();
  };
}
