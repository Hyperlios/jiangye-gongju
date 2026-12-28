# 《绛夜贡局》交接说明

## 这是什么

《绛夜贡局》是一个原创简体中文网页游戏，有五子棋（11×11，默认主推）和黑白棋（8×8）两种模式。玩家执白，绛夜执黑。参考作品是 yotogi-chan 的黑白棋游戏：https://yotogi-chan.itch.io/yuzu-othello

现在的方向是「冷血御姐 Findom + 亲手确认转账与余额抽血」，由 Levon 拍板（Item 73）。绛夜话少、冷、不解释，只管收钱；玩家每一笔都要自己按下去。

2026-12-28 的大版本由 Levon 提出：加五子棋模式、金额改成人民币的量级、女王突脸、更重的羞辱、送死玩法。

核心机制：

- **待确认划款单**：任何扣款都要玩家亲手按确认，不会自动扣。代码里只有 `src/game.js` 的 `deduct` 会动余额。小额先挂账，攒到关键节点一起弹；每局最多 6 张，加上终局清算最多 7 张（`src/bill.js` 的 `SLIP_CAP`、`slipRoom`）。
- **三档报价**：听她的话下坏棋、抓错、关键失误时出现。最低一档必被打回，划掉变灰，只能往上选。
- **账户面板**：余额、抽血条、最近划出、档案称呼。低于 30% 变深红，低于 0 进入透支。初始余额普通 ¥500、困难 ¥800、地狱 ¥1,500、至高 ¥3,000，倍率 ×1 / ×1.5 / ×2.5 / ×4。
- **强制征收**：普通档从 ¥50 起，每 0.45 秒左右涨 ¥10（按倍率放大），可以连按压住，也可以直接交。扣手腕、贴近也都有「直接交」的捷径。
- **补充条款**：只在黑白棋出现，每局一次，翻子费翻倍。不同意也照翻，另加顶嘴费。
- **清算单**：终局显示初始余额、最终余额或透支额、被榨干比例、确认和屈服次数、亲手送死次数、档案称呼。赢了棋也要签胜利税。每张单子上都有「不确认，直接离开」。
- **买先手**（五子棋）：开局二选一，免费后手或花 ¥52（按倍率放大）买先手。
- **抹子、染黑、禁手**（五子棋）：玩家摆出活三或冲四后，她会废掉最关键的一颗，每局有上限。玩家下双活三算违规，只罚玩家。
- **屈辱勾选声明**：默认不勾，不勾就按不下确认。确认按钮的文案随累计和透支变化。
- **突脸**：`src/stage.js`。瞬闪约 1 秒自动退回；锁定要玩家亲手点。突脸在单独的最高层，出现时会清掉飘字。对脸的位置写在 `styles.css`，换立绘要重新对。
- **送死**：送死格、送她一子、押上最后生活费（之后的金额翻倍）。只指棋局里送子、送赢面，不涉及现实。

金额平衡：普通档一局的目标是把 ¥500 抽到见底，或透支到 -¥600 以内。黑白棋一局的手数是五子棋的好几倍，所以反复出现的几种罚金打七折（`src/bill.js` 的 `lengthRate`）。改费用以后要两种模式各打几局看收盘余额。

## 来源

- 仓库：https://github.com/Hyperlios/jiangye-gongju
- 线上版本：https://hyperlios.github.io/jiangye-gongju/ 。推送到 `main` 会自动部署（`.github/workflows/pages.yml`）
- 工作分支：`cursor/jiangye-tribute-restyle-394f`，和 `main` 保持同一个提交
- 旧分支：`cursor/jiangye-tribute-othello-394f`（改版前的版本，只在本地，GitHub 上没有）
- 更早的来源是 Cursor 的私有仓库，历史已经完整搬过来，不再使用

## 本地运行

只需要 Node.js。没有第三方依赖，不用 `npm install`。

```bash
npm test        # 运行 tests/ 下的测试
npm run build   # 把静态文件输出到 public/
npm start       # 在 http://127.0.0.1:4173 启动本地服务器
```

浏览器打开 http://127.0.0.1:4173 。调试入口：http://127.0.0.1:4173/?debug=1

也可以不构建，直接在仓库根目录运行 `python3 -m http.server 4173 --bind 127.0.0.1`。

## 文件位置

- 台词：`src/dialogue.js`
- 账户、费用、报价、称呼、清算（不碰页面，可单独测试）：`src/bill.js`
- 打字机、立绘、飘字、突脸：`src/stage.js`
- 音效：`src/audio.js`
- 游戏流程和事件：`src/game.js`
- 五子棋规则、棋型识别、AI：`src/gomoku.js`
- 黑白棋规则：`src/othello.js`
- AI：`src/ai.js`、`src/ai-worker.js`
- 页面和样式：`index.html`、`styles.css`
- 立绘：`assets/host-idle.jpg`、`assets/host-tease.jpg`、`assets/host-caught.jpg`、`assets/host-win.jpg`
- 测试：`tests/othello.test.js`（黑白棋、账目、禁词）、`tests/gomoku.test.js`（五子棋）、`tests/humiliation.test.js`（勾选声明、突脸、送死）
- 构建和本地服务脚本：`scripts/build.js`、`scripts/serve.js`

## 改台词的规矩

- 短、冷、直，不解释自己，不复述棋盘。八成台词在 6–20 个字。
- 禁词表在 `tests/othello.test.js`，`npm test` 会扫全部源码。只有 18+ 入口 `#gate` 可以写合规说明。
- 台词不能和四张立绘矛盾：她一直在笑，也没有脱手套这类动作。
- 不照搬参考作品的代码、角色、立绘、音乐、名称或原句。

## 结算

所有金额都是虚构数值。不加入真实货币、收款码、支付跳转或任何交易。

## GitHub 预研（2026-12）

| 仓库 | 许可 | 情况 | 结论 |
| --- | --- | --- | --- |
| [intel/webapps-annex](https://github.com/intel/webapps-annex) | Apache-2.0 | HTML5 黑白棋，2016 年后没更新 | 规则部分本仓库已有，不引入 |
| [ninegua/reversi](https://github.com/ninegua/reversi) | MIT | 多人对战，跑在 Internet Computer 上 | 架构不适用 |
| [potato47/reversi-online](https://github.com/potato47/reversi-online) | MIT | Cocos Creator + Socket.io | 引擎不同，不引入 |
| [fchavonet/full_stack-othello_game](https://github.com/fchavonet/full_stack-othello_game) | 无许可 | 2025 年的网页版 | 只看，不能用代码 |
| [lihongxun945/gobang](https://github.com/lihongxun945/gobang) | 无许可 | 五子棋 AI，Alpha-Beta 加棋型评分 | 只参考思路，不能用代码 |
| [yyjhao/HTML5-Gomoku](https://github.com/yyjhao/HTML5-Gomoku) | MIT | 网页五子棋，AI 跑在 Worker 里 | 没有细看源码，不引入 |
| [kevin2014123/gomoku-ai](https://github.com/kevin2014123/gomoku-ai) | GPL-3.0 | 五子棋 AI | 许可不合适，不能用代码 |
| [artemlopatin/gomoku](https://github.com/artemlopatin/gomoku) | MIT | 小型五子棋 | 不引入 |

连打挣脱、滚动计费、确认单没有找到合适的开源实现。决定继续自研，没有复制代码，也没有加依赖。
