import { cpSync, mkdirSync, rmSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const outDir = join(root, "public");
const required = [
  "index.html",
  "styles.css",
  "src/game.js",
  "src/othello.js",
  "src/gomoku.js",
  "src/ai.js",
  "src/ai-worker.js",
  "src/dialogue.js",
  "src/bill.js",
  "src/audio.js",
  "src/stage.js",
  "src/hooks.js",
  "src/gate.js",
  "assets/host-idle.jpg",
  "assets/host-tease.jpg",
  "assets/host-win.jpg",
  "assets/host-idle-blink.jpg",
  "assets/host-idle-talk.jpg",
  "assets/host-tease-blink.jpg",
  "assets/host-tease-talk.jpg",
  "assets/host-win-blink.jpg",
  "assets/host-win-talk.jpg",
  "favicon.svg",
  "hub.css",
  "src/api.js",
  "src/economy.js",
  "src/gallery.js",
  "src/games/mindgame.js",
  "src/games/monopoly.js",
  "src/games/rush.js",
  "src/phase2-copy.js",
  "src/games/phase2.js",
  "src/views/night.js",
  "src/views/timed.js",
  "src/views/scratch.js",
  "src/views/casino.js",
  "src/views/fortune.js",
  "src/views/abyss.js",
  "src/hub.js",
  "src/hublines.js",
  "src/live.js",
  "src/reimburse.js",
  "src/views/dialogs.js",
  "src/views/dom.js",
  "src/views/gallery.js",
  "src/views/look.js",
  "src/views/mindgame.js",
  "src/views/monopoly.js",
  "src/views/reimburse.js",
  "src/views/report.js",
  "src/views/rush.js",
  "assets/gallery/gallery-closeup-gaze.jpg",
  "assets/gallery/gallery-luxury-shopping.jpg",
  "assets/gallery/gallery-night-window.jpg",
  "assets/gallery/gallery-snap-heels.jpg",
  "assets/gallery/gallery-mirror-lipstick.jpg",
  "assets/gallery/gallery-velvet-throne.jpg",
  "assets/gallery/gallery-midnight-collar.jpg",
  "assets/gallery/gallery-blackcard-tease.jpg",
  "assets/video/host-idle.mp4",
  "assets/video/host-tease.mp4",
  "assets/video/host-win.mp4",
  "assets/video/gallery-snap-heels.mp4",
];

for (const file of required) {
  if (!existsSync(join(root, file))) {
    throw new Error(`missing ${file}`);
  }
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
for (const file of ["index.html", "styles.css", "hub.css", "favicon.svg", "src", "assets"]) {
  cpSync(join(root, file), join(outDir, file), { recursive: true });
}

const html = readFileSync(join(outDir, "index.html"), "utf8");
if (!html.includes("绛夜贡局")) throw new Error("title missing");
console.log("build ok");
