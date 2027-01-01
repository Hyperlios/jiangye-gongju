import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { phase2 } from "../src/phase2-copy.js";
import * as hub from "../src/hublines.js";
import * as gallery from "../src/gallery.js";
import * as reimburse from "../src/reimburse.js";
import * as economy from "../src/economy.js";
import * as rush from "../src/games/rush.js";
import * as mind from "../src/games/mindgame.js";
import * as mono from "../src/games/monopoly.js";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const page = read("index.html");
const gate = page.match(/<section id="gate"[\s\S]*?<\/section>/)[0];

const FILES = [
  "src/phase2-copy.js", "src/hub.js", "src/hublines.js", "src/economy.js", "src/reimburse.js", "src/gallery.js", "src/api.js", "src/live.js",
  ...["views", "games"].flatMap((dir) => readdirSync(new URL(`../src/${dir}/`, import.meta.url)).map((file) => `src/${dir}/${file}`)),
];
/** 只扫会显示出来的字，注释不算。 */
const strip = (code) => code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "");
const texts = [["index.html", page.replace(gate, "")], ["hub.css", read("hub.css")], ...FILES.map((file) => [file, strip(read(file))])];

const BANNED = {
  酒吧酒托: /包厢|卡座|开台|酒水|酒吧|夜店|黑皮诺|香槟|尼格罗尼|威士忌|洋酒|红酒|爵士|服务生|前台|保安|调酒|陪酒|续杯|老熟客|尊贵的客人|压惊酒|贵宾/g,
  自问自答抖机灵: /谁包的|谁的？|骗你的|谁惯的|猜猜看|你猜怎么着|没错，就是|惊不惊喜|意不意外|嗯，有|嗯，聪明|脑子进水|赠您空气|不是[^。，]{1,12}，而是/g,
  甜宠撒娇: /宝贝|亲爱的|么么|抱抱|人家想|求你了嘛|真疼我|真喜欢我|好凶|不忍心|杂鱼|乖乖|小可爱|哥哥|主人|[♡♥～~]|哼哼|嘻嘻|人家才/g,
  古风邪教: /献上|献祭|供奉|朝贡|贡奴|叩首|跪拜|臣服于|圣女|神明|祭品|信徒|奴家|本宫|妾身|裁定|姓绛|虔诚/g,
  局内法务: /虚拟点数|没有真实收付|本游戏|仅供娱乐|不构成|法律|未成年|免责|合规|虚构|自愿参与/g,
  真实收付: /收款码|二维码|支付宝|微信|充值|日元|人民币|柚子|ゆず/g,
};

for (const [name, banned] of Object.entries(BANNED)) {
  test(`new copy has no ${name}`, () => {
    for (const [file, text] of texts) assert.deepEqual(text.match(banned) ?? [], [], file);
  });
}

test("no outside links or endpoints in the front end", () => {
  for (const [file, text] of texts) assert.deepEqual(text.match(/https?:\/\/(?!www\.w3\.org)\S+/g) ?? [], [], file);
  assert.match(read("src/api.js"), /API_BASE = ""/);
});

/** 把模块里导出的中文全捞出来。 */
function phrases(value, out = []) {
  if (typeof value === "string") { if (/[\u4e00-\u9fff]/.test(value)) out.push(value); }
  else if (value && typeof value === "object") Object.values(value).forEach((item) => phrases(item, out));
  return out;
}

test("new lines stay short, plain and cold", () => {
  const all = [phase2, hub, gallery, reimburse, economy, rush, mind, mono].flatMap((module) => phrases({ ...module }));
  assert.ok(all.length > 200, String(all.length));
  assert.deepEqual(all.filter((line) => [...line].length > 50), []);
  assert.deepEqual(all.filter((line) => /[♡～~]|[^。]哦|(?<!干)嘛|呀|啦/.test(line)), []);
});

test("she does not repeat herself across modules", () => {
  const spoken = [hub.HUB_LINES, rush.RUSH_LINES, rush.VERDICTS, mind.QUESTIONS, mind.MIND_LINES, mind.MIND_VERDICTS,
    mono.MONO_LINES, mono.MONO_VERDICTS, reimburse.ORDERS, reimburse.REWARDS, gallery.GALLERY].flatMap((group) => phrases(group));
  spoken.push(...phrases(phase2));
  const long = spoken.filter((line) => [...line].length >= 8);
  assert.deepEqual(long.filter((line, i) => long.indexOf(line) !== i), []);
});

test("the hall lists nine games, four daily cards and three ways to earn", () => {
  const ids = (tab) => hub.CARDS.filter((card) => card.tab === tab).map(({ id }) => id);
  assert.deepEqual(ids("game"), ["gomoku", "othello", "rush", "mindgame", "monopoly", "popups", "casino", "rehab", "abyss"]);
  assert.deepEqual(ids("daily"), ["reimburse", "gallery", "scratch", "fortune"]);
  assert.deepEqual(ids("earn"), ["checkin", "work", "debt"]);
  for (const { id, pain } of hub.CARDS) assert.ok(pain >= 1 && pain <= 5, id);
  for (const id of ids("game")) assert.ok(hub.SOURCES[id], id);
});

test("nothing in the hall stacks above the way out", () => {
  const css = read("hub.css");
  const layers = [...css.matchAll(/z-index:\s*(\d+)/g)].map(([, z]) => Number(z));
  assert.ok(Math.max(...layers) < 95, String(layers));
  assert.match(css, /prefers-reduced-motion/);
});

test("every album line is 6 to 20 characters", () => {
  for (const item of gallery.GALLERY) {
    for (const line of [item.note, item.locked, ...item.monologue].filter(Boolean)) {
      assert.ok([...line].length >= 6 && [...line].length <= 20, `${item.id}：${line}`);
    }
  }
});

test("the build copies every new file and the four new pictures", () => {
  const build = read("scripts/build.js");
  for (const name of ["gallery-night-window", "gallery-luxury-shopping", "gallery-snap-heels", "gallery-closeup-gaze"]) assert.ok(build.includes(name), name);
  for (const file of ["hub.css", "src/hub.js", "src/economy.js", "src/games", "src/views"]) assert.ok(build.includes(file), file);
});
