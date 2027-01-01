# 《绛夜贡局》交接说明

## 这是什么

《绛夜贡局》是一个原创简体中文网页游戏，首页是「绛夜大厅」，里面有五款游戏、报销大厅和私密相册，共用一个账户。最早的两款是五子棋（11×11，默认主推）和黑白棋（8×8），玩家执白，绛夜执黑。参考作品是 yotogi-chan 的黑白棋游戏：https://yotogi-chan.itch.io/yuzu-othello

现在的方向是「冷血御姐 Findom + 亲手确认转账与余额抽血」，由 Levon 拍板（Item 73）。绛夜话少、冷、不解释，只管收钱；玩家每一笔都要自己按下去。

2026-12-28 的大版本由 Levon 提出：加五子棋模式、金额改成人民币的量级、女王突脸、更重的羞辱、送死玩法。

同一天的 Item 77：会眨眼、会对口型的立绘，全量口语毒舌台词，加上「斩断退路」「十秒来电」「滑坡台词」三个机制，以及至高档重新配平。Levon 明确不做「口令红包胆小鬼游戏」和「犯贱实录归档 / 封口费」，不要加回来。

2026-12-29 的 Item 80：按盲评修硬伤 #2–#5。台词按真实棋面门控、开局一步付清、报销和拒付反杀、手打确认、扣款推送条、换姿势不再重影、突脸各有焦段。Levon 拍板这一轮不做的：破产拉黑真锁门、跨局连息欠债、刮刮卡、密码键盘。重开和跨局机制没有动过。

2027-01 的 Item 88：升格为大厅（Phase 1）。Levon 拍板：风格守住黑金冷血御姐，不做粉紫可爱风；首批新游戏是 RUSH、猜心、大富翁；后端选 Cloudflare 全家桶，先只做骨架，不做真实充值。

2027-01-02 的 Item 90：接入 4 支 Grok 循环短片和 4 张新相册图。大厅、标题页、对局、结算的立绘默认是短片，放不了就退回三层静图。

大厅的约定：

- **账户**：`src/economy.js` 是唯一的全站账本，存在 `localStorage`。新模块扣款走 `charge`，确认过的一定成功，可以透支；开一局新游戏要求余额为正，大富翁至少 ¥18。报销和相册买断要求余额够付。
- **棋局和账户的关系**：棋局保留自己的单局余额和四档难度。`deduct` 每扣一笔，同步一笔到全站账本，全站余额扣到 0 为止，不会因为下棋变负。
- **扣款确认**：新模块同样要玩家自己按。例外只有玩法本身写明的：RUSH 手贱和超时、大富翁来电超时、拒付罚款。
- **猜心的「赌一把」**：当场收 ¥0，下一轮翻倍，只翻一轮。
- **榜单**：没填 `API_BASE` 时，只有玩家自己那行是真的，其余是编的，界面上标着「本机」。
- **后端**：以浏览器账本为准，服务器只做备份和榜单，累计上贡只增不减。库里只存令牌的 SHA-256。R2 绑了 `MEDIA`，还没有路由用它。
- **层级**：`hub.css` 的 `z-index` 必须低于 95，那是「紧急离席」的层。`tests/copy.test.js` 会查。

棋局核心机制：

- **待确认划款单**：任何扣款都要玩家亲手按确认，不会自动扣。代码里只有 `src/game.js` 的 `deduct` 会动余额。小额先挂账，攒到关键节点一起弹；每局最多 6 张，加上终局清算最多 7 张（`src/bill.js` 的 `SLIP_CAP`、`slipRoom`）。至高档更密，中途最多 9 张（`PACE`）。
- **三档报价**：听她的话下坏棋、抓错、关键失误时出现。最低一档必被打回，划掉变灰，只能往上选。
- **账户面板**：余额、抽血条、最近划出、档案称呼。低于 30% 变深红，低于 0 进入透支。初始余额普通 ¥500、困难 ¥800、地狱 ¥1,500、至高 ¥3,000，倍率 ×1 / ×1.5 / ×2.5 / ×4。
- **强制征收**：普通档从 ¥50 起，每 0.45 秒左右涨 ¥10（按倍率放大），可以连按压住，也可以直接交。压住了是真免单，一分不扣，下一次加倍；拖到底没压住再加两成。扣手腕、贴近也都有「直接交」的捷径。
- **补充条款**：只在黑白棋出现，每局一次，翻子费翻倍。不同意也照翻，另加顶嘴费。
- **清算单**：终局显示初始余额、最终余额或透支额、被榨干比例、确认和屈服次数、亲手送死次数、档案称呼。赢了棋也要签胜利税。每张单子上都有「不确认，直接离开」。
- **开局一步卡**（五子棋）：认命后手 ¥28，抢先手 ¥78，都含入场税，一次付清，按倍率放大（`openingLines`）。
- **报销和拒付**：单子都是过日子的开销（`REIMBURSE`）。拒付没有白嫖：当场染黑一颗关键子，或者挂违约金，下一张再涨 30%–50%（`refusePenalty`、`refuseMarkup`）。报销是常见又好玩的部分，不要删。
- **手打确认**：抹子、送死、大额报价这类单子偶尔要手打 4–6 个字，每局最多 2 次（`TYPED`、`shouldType`）。去掉首尾空格后一字不差才亮按钮，中文输入法选完词再比对。
- **动账推送条**：只在 768px 以下出现，约 2.4 秒收起。它在顶栏下原地展开，不能从「紧急离席」上扫过去。
- **抹子、染黑、禁手**（五子棋）：玩家摆出活三或冲四后，她会废掉最关键的一颗，每局有上限。玩家下双活三算违规，只罚玩家。
- **屈辱勾选声明**：默认不勾，不勾就按不下确认。誓言 16–20 句，洗牌抽取，一轮内不重样（`PLEDGES`）。确认按钮的文案随累计和透支变化。
- **突脸**：`src/stage.js`。瞬闪约 1 秒自动退回；锁定要玩家亲手点。突脸在单独的最高层，出现时会清掉飘字。每种突脸有自己的底图和焦段（`FLASHES` 的 `shot`，对脸的位置在 `styles.css` 的 `[data-shot]`），换立绘要在宽屏和手机上重新对。
- **会动的立绘**：标题页、对局、移动端立绘区都是 `base` / `blink` / `talk` 三层同尺寸图片叠在一起，只改透明度，从不换 `src`。这只限同一个姿势；换姿势是压暗、硬切、再亮起，共 80–110 毫秒（`createCut`）。**姿势之间不能做透明度过渡**，否则会叠出两张脸、四只眼。眨眼每 2.6–5.4 秒一次，约两成是双眨；打字时嘴在 `talk` 和 `base` 之间切，遇到标点和打完字就合上；眨眼时嘴让位。呼吸和倾斜在 `src/stage.js` 与 `styles.css`，系统开了「减少动态效果」就停。iOS 的陀螺仪要弹权限框，这里不弹，用触摸代替。
- **动态立绘**：`src/live.js` 管开关和播放，`src/stage.js` 管什么时候露出来。短片不透明地盖在静图上，同一时刻最多露一支；换姿势照样走 `createCut` 的闪切，短片也**不能加透明度过渡**。闲坐那支的首帧和静图对得上，直接换；逼近、赢了两支裁得更窄，静图换短片时也走一次闪切（`refresh`）。短片露着的时候没有对口型，这是取舍。开关在大厅立绘右上角，存在 `jy-live`；系统开了「减少动态效果」、浏览器拒绝播放、文件加载失败，都落回会眨眼的静图，不报错。
- **短片素材**：用 `scripts/transcode.sh <原片目录>` 压。idle 和 snap 的原片首尾对不上，做成正放接倒放；tease 和 win 本来就接得上，只掐掉边上几帧。换素材先看首尾帧。
- **斩断退路**：每局问一次要不要把退出键交给她。交了，顶栏「离开」变成锁死的「已没收」，点了只会被嘲讽；不敢交，收一笔怂包费。右上角的「紧急离席」（`#btn-escape`）任何时候都能点，直接回标题页，不收钱。**这个出口不能删，也不能被遮住。** 它和任何弹窗按钮都不能重叠。
- **十秒来电**：中后盘每局一次，双模式。横幅底边钉在棋盘上沿，只往上长，不占棋盘。有别的弹窗开着时倒计时暂停。超时是突脸加一张翻倍的划款单，再记一次拉黑警告；钱仍然要玩家自己确认。
- **滑坡台词**：余额高于 70%、20–70%、低于 20% 或透支，各有一组台词，跨档时马上说，之后闲聊里偶尔再冒出来。
- **回访台词**：`localStorage` 里的 `jy-visits` 记次数，第二次来标题页会换台词。
- **送死**：送死格、送她一子、押上最后生活费（之后的金额翻倍）。次数只数这三种，交退出键不算。只指棋局里送子、送赢面，不涉及现实。

金额平衡：普通档一局的目标是把 ¥500 抽到见底，或透支到 -¥600 以内。黑白棋一局的手数是五子棋的好几倍，所以反复出现的几种罚金打七折（`src/bill.js` 的 `lengthRate`）。至高档的目标是抽掉 ¥3,000 的 70%–100% 以上，允许透支。它单独有一套倍率（`squeezeOf`）和彩池节奏（`poolGap`、`poolRate`）。用「每次都听话」的机器人实测，五子棋约 88%–240%（中位数约 102%），黑白棋约 131%–254%。改费用以后要两种模式各打几局看收盘余额。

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
- 台词门控，哪句话在什么棋面下能说（不碰页面，可单独测试）：`src/gate.js`
- 账户、费用、报价、报销、誓言、称呼、清算（不碰页面，可单独测试）：`src/bill.js`
- 打字机、立绘（眨眼、口型、倾斜）、飘字、突脸：`src/stage.js`
- 退出键、十秒来电、滑坡、回访的状态判断（不碰页面，可单独测试）：`src/hooks.js`
- 音效：`src/audio.js`
- 游戏流程和事件：`src/game.js`
- 五子棋规则、棋型识别、AI：`src/gomoku.js`
- 黑白棋规则：`src/othello.js`
- AI：`src/ai.js`、`src/ai-worker.js`
- 页面和样式：`index.html`、`styles.css`（棋局）、`hub.css`（大厅和新模块）
- 大厅：`src/hub.js`；台词 `src/hublines.js`；各模块界面 `src/views/`
- 全站账户 `src/economy.js`，报销单 `src/reimburse.js`，相册 `src/gallery.js`，新游戏规则 `src/games/`（都不碰页面，可单独测试）
- 后端适配器：`src/api.js`；后端骨架：`cloudflare/`（部署步骤在 `README.md`）
- 相册图：`assets/gallery/` 8 张，另外 3 张直接用主立绘；门槛和买断价在 `src/gallery.js`，卡片统一 `object-position: center 15%`
- 循环短片：`assets/video/` 4 支，去了音轨
- 立绘：`assets/host-idle.jpg`、`assets/host-tease.jpg`、`assets/host-win.jpg`（`host-caught.jpg` 已停用，文件还在仓库，不加载也不进构建）；idle、tease、win 各有 `-blink`、`-talk` 两张差分，尺寸都是 864×1152，像素对齐，换图必须三张一起换
- 测试：`tests/othello.test.js`（黑白棋、账目、禁词）、`tests/gomoku.test.js`（五子棋）、`tests/humiliation.test.js`（勾选声明、突脸、送死）、`tests/hooks.test.js`（立绘差分、退出键、来电、滑坡、至高档配平）、`tests/gate.test.js`（台词门控、誓言和手打、报销拒付、姿势切换、离席键布局）、`tests/economy.test.js`（全站账户、相册、适配器）、`tests/games.test.js`（报销大厅和三款新游戏）、`tests/worker.test.js`（建表和接口，用 `node:sqlite` 模拟 D1）、`tests/copy.test.js`（新增文案禁词、层级、构建清单）、`tests/live.test.js`（短片和新图、构建产物、动态立绘的开关与降级）
- 构建和本地服务脚本：`scripts/build.js`、`scripts/serve.js`

## 改台词的规矩

- 真人口语，直接、刻薄，不客气，不解释自己，不复述棋盘。大多数台词要短，长的不超过 45 个字，不然移动端放不下。
- 不写酒托会所词、自问自答抖机灵、甜宠撒娇、古风邪教词、局内法务词。
- 禁词表在 `tests/othello.test.js`，`npm test` 会扫全部源码；大厅和新模块另有 `tests/copy.test.js` 分类扫一遍。只有 18+ 入口 `#gate` 可以写合规说明。
- 说到连线、差几颗、翻几颗、你的棋路的句子，要在 `src/gate.js` 的 `WHEN` 里挂条件，棋面不成立就不能说。每个池子至少留一句不带条件的。
- 台词不能和立绘矛盾：她一直在笑，也没有脱手套这类动作。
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
| [guansss/pixi-live2d-display](https://github.com/guansss/pixi-live2d-display) | MIT | 网页播放 Live2D，约 1500 星 | 需要真正的 Live2D 模型和 Cubism 核心，这里只有平面图，不引入 |
| [micku7zu/vanilla-tilt.js](https://github.com/micku7zu/vanilla-tilt.js) | MIT | 鼠标倾斜效果，约 4000 星 | 只参考「透视加旋转加阻尼」的思路，没有复制代码 |
| [WallSpagetti/pngtuberWeb](https://github.com/WallSpagetti/pngtuberWeb) | 无许可 | 网页 PNGTuber | 只看，不能用代码 |

连打挣脱、滚动计费、确认单和三层差分立绘没有找到合适的开源实现。决定继续自研，没有复制代码，也没有加依赖。

### 大厅和新游戏（2027-01）

| 仓库 | 许可 | 情况 | 结论 |
| --- | --- | --- | --- |
| [scorpion921022/monopoly-javascript](https://github.com/scorpion921022/monopoly-javascript) | MIT | 原生 JS 大富翁，没有星 | 标准 40 格规则，和这里的 16 格不合，不引入 |
| [magguer/imperio-urbano](https://github.com/magguer/imperio-urbano) | 无许可 | 大富翁，带 3D 骰子 | 只看，不能用代码 |
| [gnuton/css-dice-roller](https://github.com/gnuton/css-dice-roller) | 无许可 | CSS 变换做的骰子 | 只参考「CSS 变换转到目标面」的思路 |
| [massu-159/cloudflare-hono-api-sample](https://github.com/massu-159/cloudflare-hono-api-sample) | 无许可 | Hono 加 D1 的接口示例 | 只看；这里路由少，不需要框架 |

限时小游戏合集一类没有搜到合适的。决定自研，没有复制代码，也没有加依赖。
