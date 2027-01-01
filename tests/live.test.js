import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { GALLERY } from "../src/gallery.js";
import { CLIPS, LIVE_KEY, createClip, createLive } from "../src/live.js";
import { CUT, SPRITES, createCut } from "../src/stage.js";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const VIDEOS = ["host-idle", "host-tease", "host-win", "gallery-snap-heels"].map((name) => `assets/video/${name}.mp4`);
const PICTURES = ["mirror-lipstick", "velvet-throne", "midnight-collar", "blackcard-tease"].map((name) => `assets/gallery/gallery-${name}.jpg`);

/* ---------- 素材 ---------- */

/** 顶层盒子的名字，按先后。 */
function boxes(data) {
  const names = [];
  for (let at = 0; at + 8 <= data.length; ) {
    names.push(data.toString("latin1", at + 4, at + 8));
    at += data.readUInt32BE(at) || data.length;
  }
  return names;
}

test("四支短片：没有音轨、moov 在前、体积压在 0.5 到 1.6 MB", () => {
  assert.deepEqual(readdirSync(new URL("assets/video/", root)).filter((name) => name.endsWith(".mp4")).sort(), VIDEOS.map((path) => path.split("/").pop()).sort());
  for (const path of VIDEOS) {
    const data = readFileSync(new URL(path, root));
    assert.ok(data.length >= 0.5e6 && data.length <= 1.6e6, `${path} ${data.length}`);
    const order = boxes(data);
    assert.ok(order.includes("moov") && order.indexOf("moov") < order.indexOf("mdat"), `${path} 不是 faststart`);
    const moov = data.subarray(0, data.indexOf("mdat", 0, "latin1"));
    assert.ok(moov.includes("vide") && moov.includes("avc1"), path);
    assert.ok(!moov.includes("soun") && !moov.includes("mp4a"), `${path} 还带着音轨`);
  }
});

test("四张新相册图都在，每张 180 到 350 KB 上下", () => {
  for (const path of PICTURES) {
    const { size } = statSync(new URL(path, root));
    assert.ok(size >= 180e3 && size <= 360e3, `${path} ${size}`);
    assert.ok(GALLERY.some(({ src }) => src === path), path);
  }
});

test("构建产物里有全部短片和新图，和源文件一样大", () => {
  execFileSync(process.execPath, ["scripts/build.js"], { cwd: root });
  for (const path of [...VIDEOS, ...PICTURES, "src/live.js", "src/views/look.js"]) {
    assert.equal(statSync(new URL(`public/${path}`, root)).size, statSync(new URL(path, root)).size, path);
  }
});

test("每个表情都有短片，被抓和逼近共用一支；只有沙发那张相册带 LIVE", () => {
  assert.deepEqual(Object.keys(CLIPS).sort(), Object.keys(SPRITES).sort());
  assert.equal(CLIPS.caught, CLIPS.tease);
  assert.deepEqual(new Set([...Object.values(CLIPS), ...GALLERY.map(({ video }) => video).filter(Boolean)]), new Set(VIDEOS));
  assert.deepEqual(GALLERY.filter(({ video }) => video).map(({ id }) => id), ["heels"]);
});

/* ---------- 开关 ---------- */

const memory = (seed = {}) => {
  const data = new Map(Object.entries(seed));
  return { data, getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, String(value)) };
};

test("开关默认开，关了记得住，再开回来也记得住", () => {
  const storage = memory();
  const live = createLive({ storage: () => storage });
  assert.equal(live.on, true);
  let told = 0;
  const off = live.watch(() => (told += 1));
  live.set(false);
  assert.deepEqual([live.on, storage.data.get(LIVE_KEY), told], [false, "off", 1]);
  assert.equal(createLive({ storage: () => storage }).on, false);
  live.set(true);
  assert.equal(createLive({ storage: () => storage }).on, true);
  off();
  live.set(false);
  assert.equal(told, 2);
});

test("系统要求减少动态效果时一律静图，开关也拧不过；存储坏了不报错", () => {
  const motion = Object.assign(new EventTarget(), { matches: true });
  const live = createLive({ storage: () => memory({ [LIVE_KEY]: "on" }), motion });
  assert.deepEqual([live.on, live.barred], [false, true]);
  live.set(true);
  assert.equal(live.on, false);
  let told = 0;
  live.watch(() => (told += 1));
  motion.matches = false;
  motion.dispatchEvent(new Event("change"));
  assert.deepEqual([live.on, told], [true, 1]);

  const broken = createLive({ storage: () => { throw new Error("SecurityError"); } });
  assert.equal(broken.on, true);
  broken.set(false);
  assert.equal(broken.on, false);
});

/* ---------- 一支短片 ---------- */

function fakeVideo(answer = () => Promise.resolve()) {
  return Object.assign(new EventTarget(), {
    dataset: { src: "assets/video/host-idle.mp4" }, src: "", currentTime: 0, plays: 0, pauses: 0,
    play() { this.plays += 1; return answer(); },
    pause() { this.pauses += 1; },
  });
}
const named = (name) => Object.assign(new Error(name), { name });
const beat = () => new Promise((resolve) => setImmediate(resolve));

test("画面真的走起来才算数，停了回到开头", () => {
  const video = fakeVideo();
  const seen = [];
  const clip = createClip(video, (ready) => seen.push(ready));
  assert.equal(video.src, "", "没要播就不去下载");
  clip.play();
  assert.equal(video.src, video.dataset.src);
  assert.equal(clip.ready, false, "叫了播放还不算，底下的静图继续垫着");
  video.dispatchEvent(new Event("playing"));
  assert.equal(clip.ready, true);
  video.currentTime = 3;
  clip.stop();
  assert.deepEqual([clip.ready, video.currentTime, video.pauses, video.autoplay], [false, 0, 1, false]);
  assert.deepEqual(seen, [true, false]);
  video.dispatchEvent(new Event("playing"));
  assert.equal(clip.ready, false, "停掉以后迟到的事件不作数");
});

test("浏览器不让自动播放：静悄悄留在静图，下次还能再试", async () => {
  let allow = false;
  const video = fakeVideo(() => (allow ? Promise.resolve() : Promise.reject(named("NotAllowedError"))));
  const clip = createClip(video);
  clip.play();
  await beat();
  assert.equal(clip.ready, false);
  allow = true;
  clip.play();
  video.dispatchEvent(new Event("playing"));
  assert.equal(clip.ready, true);
});

test("换得太快被打断不算失败；加载失败退回静图，这次打开不再试", async () => {
  const quick = fakeVideo(() => Promise.reject(named("AbortError")));
  const clip = createClip(quick);
  clip.play();
  quick.dispatchEvent(new Event("playing"));
  await beat();
  assert.equal(clip.ready, true);

  quick.dispatchEvent(new Event("error"));
  assert.equal(clip.ready, false);
  const { plays } = quick;
  clip.play();
  clip.warm();
  assert.equal(quick.plays, plays);
});

/* ---------- 闪切 ---------- */

test("静图换短片也走同一次闪切：只在全黑的时候换，闪到一半来的不会漏", () => {
  const jobs = [];
  const log = [];
  let dark = false;
  const cut = createCut({ show: (kind) => log.push([kind, dark]), dim: (on) => (dark = on), later: (fn, ms) => jobs.push([fn, ms]) });
  const next = () => jobs.shift()[0]();
  cut.refresh();
  assert.equal(jobs.length, 0, "还没亮过相，没什么可换");
  cut.to("idle");
  cut.to("tease");
  next();
  cut.refresh();
  next();
  assert.deepEqual(jobs.map(([, ms]) => ms), [CUT.dark], "亮起来以后补一次");
  next();
  next();
  assert.deepEqual(log, [["idle", false], ["tease", true], ["tease", true]]);
  assert.deepEqual([dark, jobs.length], [false, 0]);
});

test("短片没有淡入淡出，弹层和按钮都压在它上面", () => {
  const css = read("styles.css") + read("hub.css");
  for (const [, selector, body] of css.matchAll(/([^{}]*\.clip\b[^{}]*)\{([^}]*)\}/g)) {
    assert.doesNotMatch(body, /transition|animation|z-index/, selector.trim());
  }
  const code = read("src/live.js");
  for (const part of ["video.muted = true", "video.loop = true", "video.playsInline = true", 'video.preload = "metadata"', "video.autoplay = true", "video.poster = poster"]) {
    assert.ok(code.includes(part), part);
  }
  assert.match(read("index.html"), /id="btn-live"/);
  assert.match(css, /\.plate > img \{[^}]*object-fit: cover;\s*object-position: center 15%/);
});
