/**
 * 私密相册的十一张图鉴，按门槛从低到高排。need 是累计交到多少自动点亮（报销、买断、每一局扣的都算在内），
 * price 是直接拿钱包买断的价。locked 是没点亮时她挡人的话，video 是会动的那一版。
 */
export const GALLERY = [
  {
    id: "heels",
    title: "沙发上的九点半",
    src: "assets/gallery/gallery-snap-heels.jpg",
    video: "assets/video/gallery-snap-heels.mp4",
    need: 0,
    price: 0,
    note: "这张放首页，省得你老问我在干什么。",
    monologue: ["你进门的时候我就这么坐着。", "没站起来，你也不值得我站起来。", "账单在桌上，自己拿。"],
  },
  {
    id: "idle",
    title: "第一次见面",
    src: "assets/host-idle.jpg",
    need: 0,
    price: 0,
    note: "你第一眼看见的就是这张。",
    monologue: ["那天你说只是进来看看。", "我没拦你，也没信你。", "看到今天，你看出去多少钱了。"],
  },
  {
    id: "window",
    title: "雨夜的落地窗",
    src: "assets/gallery/gallery-night-window.jpg",
    need: 200,
    price: 128,
    note: "手机里是你的转账记录，她刚看完。",
    locked: "雨还在下，你在外面等着。",
    monologue: ["外面下雨，我懒得出门。", "你的消息我看见了，没回。", "先把钱转过来，再说想我的事。"],
  },
  {
    id: "shopping",
    title: "周六的战利品",
    src: "assets/gallery/gallery-luxury-shopping.jpg",
    need: 500,
    price: 268,
    note: "袋子是她挑的，小票是你的。",
    locked: "小票没付清，别惦记袋子。",
    monologue: ["逛了四个小时，腿都酸了。", "这些没一样是买给你的。", "你有小票，留着做纪念。"],
  },
  {
    id: "mirror",
    title: "镜子前三分钟",
    src: "assets/gallery/gallery-mirror-lipstick.jpg",
    need: 800,
    price: 398,
    note: "这支口红，记在你账上。",
    locked: "想看我化妆，先把钱补齐。",
    monologue: ["口红涂完就出门，你不用等。", "镜子里看见你了，没打算回头。"],
  },
  {
    id: "tease",
    title: "等你签字",
    src: "assets/host-tease.jpg",
    need: 1000,
    price: 488,
    note: "她等人签字的时候最有耐心。",
    locked: "字都没签，急着看什么。",
    monologue: ["笔就在你手边。", "我可以等，反正你迟早要签。", "你每次犹豫，我都记着秒数。"],
  },
  {
    id: "collar",
    title: "凌晨两点查账",
    src: "assets/gallery/gallery-midnight-collar.jpg",
    need: 1500,
    price: 688,
    note: "她手机里置顶的，是你的余额。",
    locked: "这个点还想看我，先转账。",
    monologue: ["我在翻你这个月的账。", "少了一笔，天亮之前补上。"],
  },
  {
    id: "win",
    title: "收完账的样子",
    src: "assets/host-win.jpg",
    need: 2000,
    price: 888,
    note: "你输得越多，这张越清楚。",
    locked: "账没收完，没空给你看。",
    monologue: ["今晚这笔收得很顺。", "你在那头没吭声，我听得出来你服了。", "明天接着来，别让我催。"],
  },
  {
    id: "gaze",
    title: "一臂之内",
    src: "assets/gallery/gallery-closeup-gaze.jpg",
    need: 3500,
    price: 1288,
    note: "花到这个数，才配让她离你这么近。",
    locked: "离这么近，你还没资格。",
    monologue: ["别躲，看着我。", "三千五换来这个距离，你觉得值。", "那就说明还能再多收一点。"],
  },
  {
    id: "blackcard",
    title: "卡在她手里",
    src: "assets/gallery/gallery-blackcard-tease.jpg",
    need: 5000,
    price: 1688,
    note: "桌上那张卡，早就不归你管了。",
    locked: "你那点额度，刷不动这张。",
    monologue: ["指甲敲三下，你就该打钱了。", "敲到第四下，我换个人收。"],
  },
  {
    id: "throne",
    title: "只有一把椅子",
    src: "assets/gallery/gallery-velvet-throne.jpg",
    need: 8000,
    price: 2288,
    note: "她坐下以后，没人敢先开口。",
    locked: "还差得远，站外面去。",
    monologue: ["椅子只有一把，你站着看。", "花了八千，也就配看到鞋跟。"],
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
