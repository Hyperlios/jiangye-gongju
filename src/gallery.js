/**
 * 私密相册的七张图鉴。need 是累计上贡到多少自动点亮，price 是直接拿钱包买断的价。
 * focus 是拍立得和列表里的取景点（object-position），wide 是横幅用的取景点。
 */
export const GALLERY = [
  {
    id: "heels",
    title: "沙发上的九点半",
    src: "assets/gallery/gallery-snap-heels.jpg",
    need: 0,
    price: 0,
    focus: "50% 10%",
    wide: "50% 12%",
    note: "这张放首页，省得你老问我在干什么。",
    monologue: ["你进门的时候我就这么坐着。", "没站起来，你也不值得我站起来。", "账单在桌上，自己拿。"],
  },
  {
    id: "idle",
    title: "第一次见面",
    src: "assets/host-idle.jpg",
    need: 0,
    price: 0,
    focus: "50% 12%",
    wide: "50% 18%",
    note: "你第一眼看见的就是这张。",
    monologue: ["那天你说只是进来看看。", "我没拦你，也没信你。", "看到今天，你看出去多少钱了。"],
  },
  {
    id: "window",
    title: "雨夜的落地窗",
    src: "assets/gallery/gallery-night-window.jpg",
    need: 200,
    price: 128,
    focus: "55% 12%",
    wide: "60% 18%",
    note: "手机里是你的转账记录，她刚看完。",
    monologue: ["外面下雨，我懒得出门。", "你的消息我看见了，没回。", "先把钱转过来，再说想我的事。"],
  },
  {
    id: "shopping",
    title: "周六的战利品",
    src: "assets/gallery/gallery-luxury-shopping.jpg",
    need: 500,
    price: 268,
    focus: "60% 12%",
    wide: "50% 18%",
    note: "袋子是她挑的，小票是你的。",
    monologue: ["逛了四个小时，腿都酸了。", "这些没一样是买给你的。", "你有小票，留着做纪念。"],
  },
  {
    id: "tease",
    title: "等你签字",
    src: "assets/host-tease.jpg",
    need: 1000,
    price: 488,
    focus: "50% 12%",
    wide: "50% 18%",
    note: "她等人签字的时候最有耐心。",
    monologue: ["笔就在你手边。", "我可以等，反正你迟早要签。", "你每次犹豫，我都记着秒数。"],
  },
  {
    id: "win",
    title: "收完账的样子",
    src: "assets/host-win.jpg",
    need: 2000,
    price: 888,
    focus: "50% 12%",
    wide: "50% 18%",
    note: "你输得越多，这张越清楚。",
    monologue: ["今晚这笔收得很顺。", "你在那头没吭声，我听得出来你服了。", "明天接着来，别让我催。"],
  },
  {
    id: "gaze",
    title: "一臂之内",
    src: "assets/gallery/gallery-closeup-gaze.jpg",
    need: 3500,
    price: 1288,
    focus: "50% 30%",
    wide: "50% 28%",
    note: "花到这个数，才配让她离你这么近。",
    monologue: ["别躲，看着我。", "三千五换来这个距离，你觉得值。", "那就说明还能再多收一点。"],
  },
];

export const galleryItem = (id) => GALLERY.find((item) => item.id === id);

/** 累计上贡到 total 时该亮的图。 */
export const earnedBy = (total) => GALLERY.filter((item) => total >= item.need).map((item) => item.id);

/** 离下一张自动点亮还差多少，全亮了返回 null。 */
export function nextUnlock(total, unlocked) {
  const next = GALLERY.filter((item) => !unlocked.includes(item.id)).sort((a, b) => a.need - b.need)[0];
  return next ? { item: next, left: Math.max(0, next.need - total), rate: next.need ? Math.min(1, total / next.need) : 1 } : null;
}
