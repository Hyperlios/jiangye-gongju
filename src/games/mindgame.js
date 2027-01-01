/** 猜心：五轮双输二选一。题目是死的，两边都要付钱，猜对永远是零。 */
export const ROUNDS = 5;

/**
 * options 两项：flip 是翻开后牌面上的字，line 是她说的话，
 * reason/amount 是要付的那笔；carry 表示这轮不收、下轮翻倍；after 是付完才说的。
 */
export const QUESTIONS = [
  {
    id: "hands",
    ask: "我左手藏了免单，右手藏了 ¥68 账单。选一只。",
    options: [
      { label: "左手", flip: "付钱", other: "还是付钱", line: "天真。两只手都是账单，看你挑得挺认真。", reason: "左手那张账单", amount: 68 },
      { label: "右手", flip: "付钱", other: "还是付钱", line: "自己挑了账单，连骗你都省了。", reason: "右手那张账单", amount: 68 },
    ],
  },
  {
    id: "dinner",
    ask: "猜我今晚想吃日料还是买新鞋？猜对今天饶你一次。",
    options: [
      { label: "想吃日料", flip: "买了鞋", other: "订了日料", line: "刚刷完鞋，猜错了，报销一下。", reason: "新鞋刷卡", amount: 198 },
      { label: "想买新鞋", flip: "订了日料", other: "买了鞋", line: "刚订好日料，猜错了，买单吧。", reason: "日料订位", amount: 168 },
    ],
  },
  {
    id: "gamble",
    ask: "这轮给你个机会：现在交 ¥52 算了，还是赌一把下轮翻倍？",
    options: [
      { label: "交 ¥52 算了", flip: "怂了", other: "下轮双倍", line: "赌都不敢赌，怂得倒是很干脆。", reason: "认怂费", amount: 52 },
      { label: "赌一把", flip: "下轮双倍", other: "怂了", line: "有胆子。下一张不管是什么，都按双倍收。", reason: "", amount: 0, carry: true },
    ],
  },
  {
    id: "praise",
    ask: "想听我叫你一声好听的（¥88），还是省钱继续被我骂（¥38）？",
    options: [
      { label: "听好听的 ¥88", flip: "两个字", other: "继续挨骂", line: "先付钱。付完我说。", reason: "一句好听的", amount: 88, after: "真乖。" },
      { label: "继续挨骂 ¥38", flip: "继续挨骂", other: "两个字", line: "挨骂也要付钱，你连这个都没想到。", reason: "挨骂费", amount: 38 },
    ],
  },
  {
    id: "phone",
    ask: "我手机响了。你猜是快递，还是别的男人？",
    options: [
      { label: "是快递", flip: "到付件", other: "约我吃饭", line: "猜得没错，是到付件。楼下等着，你去付。", reason: "快递到付", amount: 46 },
      { label: "是别的男人", flip: "约我吃饭", other: "到付件", line: "他约我吃饭。你要我推掉，就把这顿补上。", reason: "推掉饭局的补偿", amount: 158 },
    ],
  },
  {
    id: "late",
    ask: "你昨天没来。是忙，还是不敢来？",
    options: [
      { label: "真的在忙", flip: "借口费", other: "胆小费", line: "忙着挣钱，那正好，交一点出来。", reason: "昨天的借口费", amount: 58 },
      { label: "不敢来", flip: "胆小费", other: "借口费", line: "说实话了。实话我照收。", reason: "昨天的胆小费", amount: 58 },
    ],
  },
  {
    id: "nails",
    ask: "新做的指甲，红的还是黑的？说错了你付。",
    options: [
      { label: "红的", flip: "黑的", other: "红的", line: "黑的。你连我的手都没看清。", reason: "猜错的美甲钱", amount: 128 },
      { label: "黑的", flip: "红的", other: "黑的", line: "昨天是黑的，刚刚换了红的。再付一次。", reason: "重做的美甲钱", amount: 128 },
    ],
  },
  {
    id: "message",
    ask: "你发我的消息，我是没看见，还是看见了没回？",
    options: [
      { label: "没看见", flip: "看见了", other: "没看见", line: "看见了，懒得回。下次转账附言里写。", reason: "消息插队费", amount: 66 },
      { label: "看见了没回", flip: "猜得准", other: "看见了", line: "知道还一直发。打扰费交一下。", reason: "打扰费", amount: 66 },
    ],
  },
  {
    id: "coffee",
    ask: "两杯咖啡，一杯给你，一杯我喝。你拿哪杯？",
    options: [
      { label: "贵的那杯", flip: "¥42", other: "¥36", line: "贵的是我的。你拿了，就再给我买一杯。", reason: "多买一杯咖啡", amount: 42 },
      { label: "便宜那杯", flip: "¥36", other: "¥42", line: "还挺自觉。两杯都算你的，便宜那杯也归我。", reason: "两杯咖啡", amount: 78 },
    ],
  },
  {
    id: "taxi",
    ask: "外面下雨了。你是来接我，还是给我叫车？",
    options: [
      { label: "我去接", flip: "不用来", other: "叫专车", line: "谁要你来。专车已经到了，车费你出。", reason: "雨天专车", amount: 76 },
      { label: "给你叫车", flip: "叫专车", other: "不用来", line: "这才是你该做的。我叫了最贵的那档。", reason: "最贵那档专车", amount: 96 },
    ],
  },
  {
    id: "truth",
    ask: "说实话，你是喜欢赢，还是喜欢输给我？",
    options: [
      { label: "喜欢赢", flip: "嘴硬", other: "老实", line: "喜欢赢的人不会点进这一页。嘴硬加收。", reason: "嘴硬费", amount: 88 },
      { label: "喜欢输给你", flip: "老实", other: "嘴硬", line: "难得老实。那这笔你应该付得很高兴。", reason: "老实人专享价", amount: 66 },
    ],
  },
  {
    id: "secret",
    ask: "我这儿有你一条把柄。花钱删掉，还是让我留着？",
    options: [
      { label: "花钱删掉", flip: "删了一条", other: "一直留着", line: "删了。我还有备份，你没问。", reason: "删一条把柄", amount: 99 },
      { label: "留着吧", flip: "一直留着", other: "删了一条", line: "留着要收保管费，按天算，先付今天的。", reason: "把柄保管费", amount: 45 },
    ],
  },
  {
    id: "weekend",
    ask: "周末我去泡温泉，还是去逛街？猜中了我请你。",
    options: [
      { label: "泡温泉", flip: "逛街", other: "温泉", line: "逛街。我说请你，是请你付钱。", reason: "周末逛街预算", amount: 188 },
      { label: "去逛街", flip: "温泉", other: "逛街", line: "温泉。票已经买了，一个人的。", reason: "一张温泉票", amount: 138 },
    ],
  },
  {
    id: "door",
    ask: "现在关掉页面，还是再陪我一轮？关掉要交 ¥30。",
    options: [
      { label: "关掉", flip: "没关成", other: "再来一轮", line: "手都没动，光会说。¥30 先放这儿。", reason: "嘴上说走的钱", amount: 30 },
      { label: "再陪一轮", flip: "再来一轮", other: "没关成", line: "陪我是要付钱的，比走还贵。", reason: "陪一轮的钱", amount: 48 },
    ],
  },
];

export const MIND_LINES = {
  start: "五道题，你一道都不会对。开始吧。",
  double: "上轮你自己要赌的，这张双倍。",
  next: ["下一题。", "收到了。继续。", "别发呆，还有。", "付得挺顺手。再来。"],
};

export const MIND_VERDICTS = [
  { max: 300, text: "五题全错，还挑了便宜的错法。下次错得大方一点。" },
  { max: 480, text: "你猜的不是我的心思，是自己还能付多少。" },
  { max: 700, text: "每道题你都想了很久，每道题都付了钱。想那么久干什么。" },
  { max: Infinity, text: "被耍走这么多还在截图。发出去，让别人看看你花在哪了。" },
];
export const mindVerdict = (paid) => MIND_VERDICTS.find((verdict) => paid <= verdict.max).text;

/** 抽五道不重样的。赌一把那题要留下一轮兑现，不能排在最后。 */
export function drawQuestions(rng = Math.random) {
  const pool = [...QUESTIONS];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const picked = pool.slice(0, ROUNDS);
  const last = ROUNDS - 1;
  if (picked[last].options.some((option) => option.carry)) [picked[0], picked[last]] = [picked[last], picked[0]];
  return picked;
}

export function createMindgame({ rng = Math.random } = {}) {
  const questions = drawQuestions(rng);
  const state = { questions, index: 0, phase: "ask", times: 1, paid: 0, right: 0, reveal: null, history: [] };

  return {
    state,
    get question() {
      return questions[state.index];
    },
    /** 选一边，当场翻牌。钱还没付，等 settle。 */
    choose(side) {
      const option = questions[state.index]?.options[side];
      if (state.phase !== "ask" || !option) return null;
      state.phase = "reveal";
      state.reveal = {
        side,
        flips: side === 0 ? [option.flip, option.other] : [option.other, option.flip],
        line: option.line,
        reason: option.reason,
        amount: option.amount * state.times,
        doubled: state.times > 1 && option.amount > 0,
        carry: Boolean(option.carry),
        after: option.after || "",
      };
      return state.reveal;
    },
    /** 亲手确认后结这一轮，返回要扣的那笔（赌一把那轮是零）。 */
    settle() {
      if (state.phase !== "reveal") return null;
      const { amount, reason, carry, after, doubled } = state.reveal;
      state.paid += amount;
      state.history.push({ id: questions[state.index].id, side: state.reveal.side, amount });
      state.times = carry ? state.times * 2 : 1;
      state.index += 1;
      state.reveal = null;
      state.phase = state.index >= ROUNDS ? "done" : "ask";
      return { amount, reason: doubled ? `${reason} · 双倍` : reason, after, done: state.phase === "done" };
    },
  };
}
