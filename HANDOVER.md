# 《绛夜贡局》交接说明

## 这是什么

《绛夜贡局》是一个原创简体中文网页游戏：8×8 贡系黑白棋。玩家执白，绛夜执黑。参考作品是 yotogi-chan 的黑白棋游戏：https://yotogi-chan.itch.io/yuzu-othello

对局里有偷子异议、假晃、指路诱惑、连打挣脱、全盘变蜜色、地狱好棋拦截、特别诱惑、干扰窗，以及「交给她」裁定。

## 来源

- 源仓库（私有）：https://cursor.com/codebase/hyperlios/jiangye-gongju
- clone 地址：https://origin.cursor.com/hyperlios/jiangye-gongju.git
- 最新版本分支：`cursor/jiangye-tribute-restyle-394f`
- 最新提交：`036b5cdb9c5b4eb250055ddaafd359520a437437`（Rewrite 绛夜 lines without reusing earlier sentence frames）
- 其他分支：`main`（只有初始化提交，旧版）、`cursor/jiangye-tribute-othello-394f`（改版前的版本）
- 线上版本：https://jiangye-gongju.apps.grok.bot

这个本地仓库是按源仓库的文件和提交信息逐个重建的，每个文件、目录树和提交的 Git 哈希都和源仓库一致，所以完整历史和三个分支都在。本地的 `origin` 没有配置，因为私有源仓库需要登录才能访问。

## 本地运行

需要 Node.js（构建和测试）和 Python 3（本地服务器）。没有第三方依赖，不用 `npm install`。

```bash
npm test        # 运行 tests/ 下的测试
npm run build   # 把静态文件输出到 public/
npm start       # 在 http://127.0.0.1:4173 启动本地服务器
```

浏览器打开 http://127.0.0.1:4173 。调试入口：http://127.0.0.1:4173/?debug=1

也可以不构建，直接在仓库根目录运行 `python3 -m http.server 4173 --bind 127.0.0.1`。

## 文件位置

- 台词：`src/dialogue.js`
- 游戏流程和事件：`src/game.js`
- 黑白棋规则：`src/othello.js`
- AI：`src/ai.js`、`src/ai-worker.js`
- 页面和样式：`index.html`、`styles.css`
- 立绘：`assets/host-idle.jpg`、`assets/host-tease.jpg`、`assets/host-caught.jpg`、`assets/host-win.jpg`
- 构建脚本：`scripts/build.js`

## 用户反馈

用户觉得现在的台词很尬，整体也不够像一个贡系游戏。用户希望台词贴近原版的语气，而不是继续新写原创台词。之前的要求是不要照搬原版的代码、角色、立绘、音乐、名称或原句。

## 结算

结算只使用虚拟点数，不加入真实货币、收款或收款码。
