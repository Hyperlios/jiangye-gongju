/**
 * 台词门控：凡是点评棋局的话，都得棋盘上真有那回事才说得出口。
 * readBoard 把盘面读成几个数，WHEN 写明哪句话要什么局面。
 * 有条件的句子缺了依据就当作不成立，宁可换一句泛泛的，也不对着空棋盘喊“还差两颗”。
 */
import { BLACK, EMPTY, WHITE } from "./othello.js";

const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];
const at = (board, r, c) => (board[r] === undefined ? undefined : board[r][c]);

/** 逐个看能放下五颗的直线段，跳过出界的。 */
function eachWindow(board, visit) {
  for (let r = 0; r < board.length; r += 1) {
    for (let c = 0; c < board.length; c += 1) {
      for (const [dr, dc] of DIRS) {
        const cells = [0, 1, 2, 3, 4].map((i) => [r + dr * i, c + dc * i]);
        if (at(board, ...cells[4]) !== undefined) visit(cells);
      }
    }
  }
}

const rival = (color) => (color === BLACK ? WHITE : BLACK);

/** 还成得了五的那些线段里，最多已经摆了几颗。3 就是还差两颗，4 就是还差一颗。 */
export function reach(board, color) {
  let best = 0;
  eachWindow(board, (cells) => {
    const seen = cells.map(([r, c]) => board[r][c]);
    if (!seen.includes(rival(color))) best = Math.max(best, seen.filter((v) => v === color).length);
  });
  return best;
}

/** 紧挨着连成一串、并且还有地方成五的，最长几颗。 */
export function run(board, color) {
  let best = 0;
  eachWindow(board, (cells) => {
    const seen = cells.map(([r, c]) => board[r][c]);
    if (seen.includes(rival(color))) return;
    let streak = 0;
    for (const v of seen) {
      streak = v === color ? streak + 1 : 0;
      best = Math.max(best, streak);
    }
  });
  return best;
}

/** 落在 cell 的这一子，断掉了对方多长的一条线。 */
export function cutBy(board, cell, victim) {
  let best = 0;
  eachWindow(board, (cells) => {
    if (!cells.some(([r, c]) => r === cell[0] && c === cell[1])) return;
    const rest = cells.filter(([r, c]) => r !== cell[0] || c !== cell[1]).map(([r, c]) => board[r][c]);
    if (!rest.includes(rival(victim))) best = Math.max(best, rest.filter((v) => v === victim).length);
  });
  return best;
}

/**
 * 把盘面读成门控要的数。
 * last 是上一手 {cell, by, flips}；broken 是她抹子之前你那条线的长度；lastLost 是上一局输没输。
 */
export function readBoard(mode, board, { last = null, broken = 0, lastLost = false } = {}) {
  const cells = board.flat();
  const count = (color) => cells.filter((v) => v === color).length;
  const facts = { mode, mine: count(WHITE), hers: count(BLACK), empties: count(EMPTY), broken, lastLost };
  const flips = last?.flips || 0;
  facts.flips = last?.by === BLACK ? flips : 0;
  facts.myFlips = last?.by === WHITE ? flips : 0;
  if (mode !== "gomoku") return { ...facts, reach: 0, run: 0, hersRun: 0, cut: 0, block: 0 };
  facts.reach = reach(board, WHITE);
  facts.run = run(board, WHITE);
  facts.hersRun = run(board, BLACK);
  facts.cut = last?.cell && last.by === BLACK ? cutBy(board, last.cell, WHITE) : 0;
  facts.block = last?.cell && last.by === WHITE ? cutBy(board, last.cell, BLACK) : 0;
  return facts;
}

/** 哪句话要什么局面。没列在这里的句子随时能说。 */
export const WHEN = {
  // 上一局确实输了
  "输成那样还敢回来，钱凑齐了？": (f) => f.lastLost,
  "刚那盘被我翻得没几颗白的，还没挨够是吧。": (f) => f.lastLost,
  // 她这一手真的断了你的线
  "这条线断了。你接着做梦。": (f) => f.cut >= 3,
  "你连到哪儿，我就踩到哪儿。": (f) => f.cut >= 2,
  "三颗就高兴成这样，没见过世面。": (f) => f.cut === 3 || f.run === 3,
  "堵你都不用抬眼。": (f) => f.cut >= 2,
  "这一子下去，你前面全白摆了。": (f) => f.cut >= 3,
  "还差两颗？你永远差两颗。": (f) => Math.max(f.cut, f.reach) === 3,
  // 你得先有棋，她才谈得上看穿你
  "你那点路数，写在脸上了。": (f) => f.mine >= 3,
  "别数了，越数越难看。": (f) => f.mine >= 3,
  "你的子站那儿，等的就是我。": (f) => f.mine >= 1,
  "蠢得这么稳定，也算特长。": (f) => f.mine >= 3,
  "又废一颗。随你。": (f) => f.mine >= 2,
  "你摆得挺好看，可惜我不让。": (f) => f.mine >= 3,
  "你占的那些，我还没开始拿。": (f) => f.mine >= 3,
  // 你真的快成了，或者真的堵住了她
  "眼看要成了？那就更不能成。": (f) => f.reach >= 3,
  "会连线了？那也轮不到你赢。": (f) => f.reach >= 3,
  "知道堵了。早干什么去了？": (f) => f.block >= 3,
  // 她自己真的连起来了
  "我都快连上了，你在看哪儿？": (f) => f.hersRun >= 3,
  "又连上了。你就这么看着我连？": (f) => f.hersRun >= 3,
  "这几颗连着，看得懂吗？付钱。": (f) => f.hersRun >= 3,
  // 黑白棋：真翻了子才拿翻子说事
  "拿走了。要哭出去哭。": (f) => f.flips > 0,
  "又没了。习惯就好。": (f) => f.flips > 0 || f.cut >= 3,
  "这几颗归我了，你干看着吧。": (f) => f.flips >= 2,
  "翻你几颗就这副表情，心疼给谁看。": (f) => f.flips >= 2,
  "你下一颗我翻三颗，这账你算得过来吗？": (f) => f.flips >= 3,
  "你攒了半盘的白子，我一手就给你清了。": (f) => f.flips >= 8,
  "翻我几颗就偷着乐？等着，我加倍翻回来。": (f) => f.myFlips >= 2,
  "多两颗白的就美成这样？等会儿一把全给你翻了。": (f) => f.mine > f.hers,
  "你现在占得越多，等会儿黑得越快。": (f) => f.mine > f.hers,
  "白的都快找不着了，跟你钱包一个样。": (f) => f.mine <= 12,
  // 收官的话，等格子真的不多了再说
  "没剩几格了，你那点白的还够我翻两手。": (f) => f.empties <= 16,
  "最后几步别磨蹭，我还等着去逛街呢。": (f) => f.empties <= 10,
  "棋快下完了，你钱包也快下完了。": (f) => f.empties <= 16,
  // 抹子：broken 是抹掉之前你那条线的长度
  "眼看要赢了吧？我偏不让。看着它变黑，然后把钱交了。": (f) => f.broken >= 3,
  "差一颗是吧？现在差两颗了。": (f) => f.broken === 4,
  "花钱买的先手，三步就被我废了。丢不丢人？": (f) => f.mine <= 4,
};

/** 没有条件的随便说；有条件的，没给盘面就当不成立。 */
export const allowed = (line, facts) => !WHEN[line] || Boolean(facts && WHEN[line](facts));
