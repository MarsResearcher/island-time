# 小岛时光 · Island Time

> 一个可以慢下来的地方。（v6：苔藓绒感 · 莫奈色斑可读 · 夜地变冷 · 果冻毛玻璃）
> 风很轻，花开着，屋里的灯会为你亮起——戴上耳机，慢慢走走。

![小岛时光 · 夜晚](shots/v6/desk-4-night.png)

| 黄昏 | 散步转视角 |
|---|---|
| ![黄昏](shots/v6/desk-3-dusk.png) | ![散步](shots/v6/desk-5-walk-rotate.png) |

🌐 在线体验：<https://marsresearcher.github.io/island-time/>

**English summary:** *Island Time* is a cozy, low-poly 3D walkable healing scene built with three.js. Stroll a small floating island with a cottage, pond, trees, flowers, lanterns and a bench as a little bunny-like character. No score, no timer, no goals. Switch between morning / afternoon / dusk / night with smooth lighting transitions, and listen to fully procedural Web Audio music, birdsong, insects and footsteps. Runs offline from `index.html` (bundled into `cozy.js`). MIT licensed.

---

## 怎么玩

1. 打开在线地址，或**双击 `index.html`**（代码已打包进 `cozy.js`，`file://` 直接运行，无需联网和服务器）。
2. 建议戴上耳机，**轻触进入**。
3. 随便走走，没有目标，也不会结束。

## 操作

| 操作 | 桌面端 | 移动端 |
|---|---|---|
| 散步 | `WASD` / 方向键 | 左下角虚拟摇杆 |
| 跳跃 | `空格` | — |
| 转视角 | 鼠标拖动 | 单指拖动画面 |
| 远近 | 鼠标滚轮 | — |
| 切换时间 | 底部按钮 **上午 / 下午 / 黄昏 / 夜晚** | 同左 |
| 声音 | 右上角 **♪ 声音 / 静音** | 同左 |

## 截图（v6）

| 上午 | 下午 | 黄昏 | 夜晚 |
|---|---|---|---|
| ![上午](shots/v6/desk-1-morning.png) | ![下午](shots/v6/desk-2-afternoon.png) | ![黄昏](shots/v6/desk-3-dusk.png) | ![夜晚](shots/v6/desk-4-night.png) |

| 开始 | 散步转视角 | 夜里的小屋 | 兔子近景 | 背面棉尾 | 池塘近景 |
|---|---|---|---|---|---|
| ![开始](shots/v6/desk-0-start.png) | ![散步](shots/v6/desk-5-walk-rotate.png) | ![小屋](shots/v6/desk-6-night-house.png) | ![兔子](shots/v6/desk-7-close-bunny.png) | ![背面](shots/v6/desk-7b-bunny-back.png) | ![池塘](shots/v6/desk-8-close-pond.png) |

v2 → v5 → v6 对比：

| 下午 | 夜晚 |
|---|---|
| ![下午三联](shots/v6/compare-afternoon-v2-v5-v6.png) | ![夜晚三联](shots/v6/compare-night-v2-v5-v6.png) |

移动端（竖屏）：

| 开始 | 下午 | 黄昏 |
|---|---|---|
| <img src="shots/v6/mobile-0-start.png" width="220"> | <img src="shots/v6/mobile-1-afternoon.png" width="220"> | <img src="shots/v6/mobile-2-dusk.png" width="220"> |

## 本地运行 / 开发

```bash
# 直接玩：双击 index.html 即可
# 修改源码后重新打包：
npm install
npm run build        # esbuild src/main.js → cozy.js
# 重新截图（需要本机 Chrome；可用 CHROME_PATH、SHOTS_DIR 覆盖默认值）：
CHROME_PATH=/path/to/chrome npm run shots   # 默认截图 → shots/v6/
SHOTS_DIR=shots/v5 npm run shots            # 如需重打其他版本目录
```

## 目录

```
index.html   页面与 UI（毛玻璃按钮、开始遮罩）
cozy.js      打包后的完整程序（three.js 已内置）
src/main.js  源码：场景、光照、时间、音频、输入
shot.mjs     v1 截图脚本
shot2.mjs    截图脚本（默认输出 shots/v6/）
shots/       截图（v1 在根目录，v2–v6 分子目录）
DESIGN.md    设计说明
```

## 许可

MIT
