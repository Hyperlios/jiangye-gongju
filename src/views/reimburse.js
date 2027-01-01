import { formatYuan } from "../bill.js";
import { HUB_LINES } from "../hublines.js";
import { ORDERS, createOrderPledge, ordersFor, progressOf, rewardAt } from "../reimburse.js";
import { nextUnlock } from "../gallery.js";
import { button, h, yuan } from "./dom.js";

/** 独立日常报销大厅：八张单子，挑着付。 */
export function mountReimburse(body, ctx) {
  const { economy, dialogs, sfx } = ctx;
  const pledgeFor = createOrderPledge();
  const line = h("p", { class: "room-line", "aria-live": "polite" }, HUB_LINES.reimburse);
  const meter = h("i");
  const count = h("b", { class: "num" });
  const left = h("span");
  const goal = h("p", { class: "goal" });
  const list = h("div", { class: "orders" });
  const cards = new Map();

  async function settle(order) {
    if (economy.state.reimbursedToday.includes(order.id)) return;
    if (economy.balance < order.amount) return dialogs.guide({ line: HUB_LINES.short });
    const yes = await dialogs.bill({
      title: "报销单",
      line: order.amount >= 150 ? "这张不便宜。想付就先表个态。" : "看清楚名目再付，付了不退。",
      reason: order.reason,
      amount: order.amount,
      pledge: pledgeFor(order.amount),
      yes: "报销",
    });
    if (!yes || !ctx.alive()) return;
    if (!economy.reimburse(order)) return;
    sfx.confirm();
    sfx.drain(order.amount);
    const progress = progressOf(economy.state.reimbursedToday);
    const reward = rewardAt(progress.count);
    ctx.say(line, order.reply);
    paint();
    const card = cards.get(order.id);
    card.classList.add("fresh");
    if (reward) {
      await ctx.wait(1500);
      if (ctx.alive()) award(reward, progress);
    }
  }

  function award(text, progress) {
    sfx.stamp();
    const next = nextUnlock(economy.state.totalTribute, economy.state.unlockedGallery);
    dialogs.note(progress.left ? `今天第 ${progress.count} 张` : "今天全部报完", [
      h("p", { class: "slip-line" }, text),
      h("p", { class: "slip-after" }, next
        ? `相册里《${next.item.title}》还差 ${formatYuan(next.left)} 就亮。`
        : "相册七张全亮了，再没有可以给你看的。"),
      button("去看相册", () => ctx.go("gallery"), "solid"),
      button("知道了", () => dialogs.close()),
    ]);
  }

  function paint() {
    const { reimbursedToday, totalTribute, unlockedGallery } = economy.state;
    const progress = progressOf(reimbursedToday);
    count.textContent = `${progress.count}/${ORDERS.length}`;
    left.textContent = progress.left ? `还有 ${formatYuan(progress.pending)} 没人认` : "今天的全清了，明天再来";
    meter.style.transform = `scaleX(${progress.count / ORDERS.length})`;
    const next = nextUnlock(totalTribute, unlockedGallery);
    goal.textContent = next ? `再交 ${formatYuan(next.left)}，相册《${next.item.title}》自动点亮` : "相册已全部点亮";
    for (const [id, card] of cards) {
      const done = reimbursedToday.includes(id);
      card.classList.toggle("done", done);
      card.disabled = done;
      card.querySelector(".order-go").textContent = done ? "已报销" : "报销";
    }
  }

  for (const order of ordersFor(economy.state.day)) {
    const card = h("button", { class: "order", type: "button", onclick: () => settle(order) },
      h("small", {}, order.tag),
      h("strong", {}, order.reason),
      h("span", { class: "order-foot" }, yuan(order.amount), h("span", { class: "order-go" }, "报销")));
    cards.set(order.id, card);
    list.append(card);
  }

  body.append(
    h("header", { class: "room-hero" },
      h("img", { src: "assets/gallery/gallery-luxury-shopping.jpg", alt: "绛夜靠在暗红丝绒沙发上，脚边是购物袋", style: "object-position:50% 20%" }),
      h("div", { class: "room-hero-text" },
        h("h2", {}, "日常报销大厅"),
        line,
        h("div", { class: "order-meter" }, h("p", {}, "今日已报 ", count, left), h("div", { class: "hub-bar" }, meter)),
        goal)),
    list,
  );
  paint();
  return economy.on(paint);
}
