import { any, h, put } from "./dom.js";
import { GALLERY } from "../gallery.js";
import { phase2 } from "../phase2-copy.js";
import { maskProgress, scratchPrice, scratchStage } from "../games/phase2.js";
import { night, tag, note, heading, gold, quote, seal, box, yen, fill } from "./night.js";

const W = 480, H = 600;
function coat(c) {
  const g = c.createLinearGradient(0, 0, W, H);
  ["#35251a", "#a27a41", "#48321f", "#be965d", "#291611"].forEach((v, i) => g.addColorStop(i / 4, v));
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.strokeStyle = "#ffdc9438";
  for (let x = -H; x < W; x += 24) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x + H, H);
    c.moveTo(x, H);
    c.lineTo(x + H, 0);
    c.stroke();
  }
  c.fillStyle = "#210c0ae8";
  c.fillRect(0, 245, W, 110);
  c.fillStyle = "#f9d697";
  c.textAlign = "center";
  c.font = "bold 32px serif";
  c.fillText("✦   滑 动 刮 开   ✦", W / 2, 312);
  c.globalCompositeOperation = "destination-out";
  c.strokeStyle = "#000";
  c.lineWidth = 78;
  c.lineCap = "round";
}

export function mountScratch(body, ctx) {
  const { intro, stages, traps } = phase2.scratch;
  const { show, close, retry } = night(body, ctx, "scratch");
  const unlocked = ctx.economy.state.unlockedGallery;
  const owned = item => unlocked.includes(item.id);
  const order = [...GALLERY].sort((a, b) => owned(a) - owned(b));
  const picture = item => h("img", { src: item.src, alt: item.title });
  const line = quote(any(owned(order[0]) ? intro.allUnlockedLines : intro.selectLines));
  const picker = box("scratch-picker");
  const preview = box("scratch-preview");
  function select(item) {
    for (const el of picker.children) el.setAttribute("aria-pressed", el.dataset.id === item.id);
    const photo = picture(item);
    const start = gold(`${intro.startButton} · 每 2% ${yen(scratchPrice(item.price))}`, async () => {
      start.disabled = true;
      start.textContent = "正在铺开相纸…";
      try {
        await photo.decode();
      } catch {
        if (!ctx.alive() || !preview.contains(photo)) return;
        start.textContent = "图片未载入 · 点此重试";
        photo.src = item.src;
        start.disabled = false;
        return;
      }
      // 期间可能离席或切换照片。原图能显示之后才允许刮擦和记账。
      if (ctx.alive() && preview.contains(photo)) begin(item, photo);
    });
    put(preview, box("scratch-picture" + (owned(item) ? "" : " veiled"), photo),
      box("night-panel", tag(owned(item) ? "已点亮 · 可重刮" : "待解锁"), heading(item.title), line, note(intro.rule),
        note(fill(intro.buyoutHint, { buyout: yen(item.price) })),
        start));
  }
  for (const item of order) picker.append(h("button", { type: "button", "data-id": item.id, onclick: () => {
    ctx.say(line, any(owned(item) ? intro.allUnlockedLines : intro.selectLines));
    select(item);
  } }, owned(item) ? "◆ " : "◇ ", item.title));
  select(order[0]);
  show(tag(intro.headline), preview, picker);

  function begin(item, photo) {
    const canvas = h("canvas", { width: W, height: H, "aria-label": "滑动刮开" });
    const c = canvas.getContext("2d", { willReadFrequently: true });
    coat(c);
    const price = scratchPrice(item.price);
    const board = box("scratch-board", photo, canvas);
    const status = tag(""), prompt = box("scratch-trap");
    const meter = h("progress", { max: 100, value: 0 });
    const mines = Array.from({ length: item.price >= 688 ? 3 : 2 }, (_, i) => ({
      x: Math.floor(W * (0.15 + Math.random() * 0.7)),
      y: Math.floor(H * (0.12 + i * 0.29 + Math.random() * 0.2)), trap: any(traps),
    }));
    let percent = 0, spent = 0, pointer = null, last, stage;
    const pending = [];
    prompt.hidden = true;
    board.append(prompt);
    show(box("scratch-play", board, box("night-panel", heading(item.title), status, meter, line,
      note(`每 2% 扣 ${yen(price)} · 买断 ${yen(item.price)} · 藏有 ${mines.length} 张加单券`))));
    function paint() {
      status.textContent = `刮开 ${percent}% · 已扣 ${yen(spent)}`;
      meter.value = percent;
      const key = scratchStage(percent);
      if (stage !== key && percent < 100) ctx.say(line, any(stages[key]));
      stage = key;
    }
    paint();
    function check() {
      paint();
      const t = pending[0];
      prompt.hidden = !t;
      if (t) {
        pointer = null;
        put(prompt, tag(t.title), note(t.text), gold(t.btnLabel, () => {
          pending.shift();
          ctx.pay(t.amount, t.reason);
          spent += t.amount;
          check();
        }));
      } else if (percent === 100) {
        pointer = null;
        ctx.economy.unlockScratch(item.id);
        ctx.sfx.stamp();
        const diff = spent - item.price;
        const text = fill(diff > 0 ? any(stages.p100) : stages.p100[4],
          { spent: yen(spent), buyout: yen(item.price), diff: yen(diff) });
        show(box("scratch-play", box("scratch-picture", photo), box("night-panel",
          seal(owned(item) ? "重刮完成" : "相册点亮"), heading(item.title), tag("100% · " + yen(spent)),
          note(`买断 ${yen(item.price)} · ${diff >= 0 ? "多花" : "省下"} ${yen(Math.abs(diff))}`), quote(text),
          gold("去看相册", () => ctx.go("gallery")), retry())));
      }
    }
    function rub(e) {
      if (e.pointerId !== pointer) return;
      const r = canvas.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
      c.beginPath();
      c.moveTo(last?.x ?? x + 0.1, last?.y ?? y);
      c.lineTo(x, y);
      c.stroke();
      last = { x, y };
      const { units, percent: next, hits } = maskProgress(c.getImageData(0, 0, W, H), mines, percent);
      percent = next;
      for (const mine of hits) {
        pending.push(mine.trap);
        mines.splice(mines.indexOf(mine), 1);
      }
      if (units) {
        const cost = units * price;
        spent += cost;
        ctx.pay(cost, `刮图 · ${item.title} ×${units}`);
        const pop = box("scratch-cost", "-" + yen(cost));
        pop.style.left = Math.max(12, Math.min(86, x / W * 100)) + "%";
        pop.style.top = Math.max(12, Math.min(94, y / H * 100)) + "%";
        board.append(pop);
        setTimeout(() => pop.remove(), 680);
      }
      check();
    }
    canvas.onpointerdown = e => {
      if (pointer !== null || pending.length || e.button !== 0) return;
      pointer = e.pointerId;
      canvas.setPointerCapture(pointer);
      last = null;
      rub(e);
    };
    canvas.onpointermove = rub;
    canvas.onlostpointercapture = e => { if (e.pointerId === pointer) pointer = null; };
  }
  return close;
}
