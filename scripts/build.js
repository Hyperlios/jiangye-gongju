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
  "assets/host-idle.jpg",
  "assets/host-tease.jpg",
  "assets/host-caught.jpg",
  "assets/host-win.jpg",
  "assets/host-idle-blink.jpg",
  "assets/host-idle-talk.jpg",
  "assets/host-tease-blink.jpg",
  "assets/host-tease-talk.jpg",
  "assets/host-win-blink.jpg",
  "assets/host-win-talk.jpg",
  "favicon.svg",
];

for (const file of required) {
  if (!existsSync(join(root, file))) {
    throw new Error(`missing ${file}`);
  }
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
for (const file of ["index.html", "styles.css", "favicon.svg", "src", "assets"]) {
  cpSync(join(root, file), join(outDir, file), { recursive: true });
}

const html = readFileSync(join(outDir, "index.html"), "utf8");
if (!html.includes("绛夜贡局")) throw new Error("title missing");
console.log("build ok");
