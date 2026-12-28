# 《绛夜贡局》交接说明

## 这是什么

《绛夜贡局》是一个原创简体中文网页游戏：8×8 贡系黑白棋。玩家执白，绛夜执黑。参考作品是 yotogi-chan 的黑白棋游戏：https://yotogi-chan.itch.io/yuzu-othello

现在的方向是「冷血御姐 Findom + 亲手确认转账与余额抽血」，由 Levon 拍板（Item 73）。绛夜话少、冷、不解释，只管收钱；玩家每一笔都要自己按下去。

核心机制：

- **待确认划款单**：任何扣款都要玩家亲手按确认，不会自动扣。代码里只有 `src/game.js` 的 `deduct` 会动余额。小额先挂账，攒到关键节点一起弹；每局最多 6 张，加上终局清算最多 7 张（`src/bill.js` 的 `SLIP_CAP`、`slipRoom`）。
- **三档报价**：听她的话下坏棋、抓错、关键失误时出现。最低一档必被打回，划掉变灰，只能往上选。
- **账户面板**：余额、抽血条、最近划出、档案称呼。低于 30% 变深红，低于 0 进入透支。初始余额普通 1 万、困难 1.5 万、地狱 3 万、至高 5 万。
- **强制征收**：金额每秒往上滚，可以连按压住，也可以直接交。扣手腕、贴近也都有「直接交」的捷径。
- **补充条款**：每局一次，翻子费翻倍。不同意也照翻，另加顶嘴费。
- **清算单**：终局显示初始余额、最终余额或透支额、被榨干比例、确认和屈服次数、档案称呼。赢了棋也要签胜利税。每张单子上都有「不确认，直接离开」。

## 来源

- 源仓库（私有）：https://cursor.com/codebase/hyperlios/jiangye-gongju
- clone 地址：https://origin.cursor.com/hyperlios/jiangye-gongju.git
- 最新版本分支：`cursor/jiangye-tribute-restyle-394f`
- 最新提交：以本地 `git log -1` 为准。本地这个分支比源仓库新，还没有推送过
- 其他分支：`main`（只有初始化提交，旧版）、`cursor/jiangye-tribute-othello-394f`（改版前的版本）
- 线上版本：https://jiangye-gongju.apps.grok.bot （还是改版前的内容）

这个本地仓库是按源仓库的文件和提交信息逐个重建的，重建时每个提交的 Git 哈希都和源仓库一致，完整历史和三个分支都在。本地的 `origin` 没有配置，因为私有源仓库需要登录才能访问。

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
- 打字机、立绘、飘字：`src/stage.js`
- 音效：`src/audio.js`
- 游戏流程和事件：`src/game.js`
- 黑白棋规则：`src/othello.js`
- AI：`src/ai.js`、`src/ai-worker.js`
- 页面和样式：`index.html`、`styles.css`
- 立绘：`assets/host-idle.jpg`、`assets/host-tease.jpg`、`assets/host-caught.jpg`、`assets/host-win.jpg`
- 构建和本地服务脚本：`scripts/build.js`、`scripts/serve.js`

## 改台词的规矩

- 短、冷、直，不解释自己，不复述棋盘。八成台词在 6–18 个字。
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

连打挣脱、滚动计费、确认单没有找到合适的开源实现。决定继续自研，没有复制代码，也没有加依赖。
