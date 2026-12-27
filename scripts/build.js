import { cpSync, mkdirSync, rmSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const dist = join(root, "dist");
const required = [
  "index.html",
  "styles.css",
  "src/game.js",
  "src/othello.js",
  "src/ai.js",
  "src/ai-worker.js",
  "src/dialogue.js",
  "assets/host-idle.jpg",
  "assets/host-tease.jpg",
  "assets/host-caught.jpg",
  "assets/host-win.jpg",
  "favicon.svg",
];

for (const file of required) {
  if (!existsSync(join(root, file))) {
    throw new Error(`missing ${file}`);
  }
}

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
for (const file of ["index.html", "styles.css", "favicon.svg", "src", "assets"]) {
  cpSync(join(root, file), join(dist, file), { recursive: true });
}

const html = readFileSync(join(dist, "index.html"), "utf8");
if (!html.includes("绛夜贡局")) throw new Error("title missing");
console.log("build ok");
