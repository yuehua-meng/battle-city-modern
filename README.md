# Battle City · Modern Edition

**[▶ 在线试玩](https://yuehua-meng.github.io/battle-city-modern/)** · **简体中文** · [English](README.en.md)

**坦克大战现代版**　·　单人街机防守　·　键盘 / 触屏　·　可离线游玩

绕过水道，从砖墙上轰出一道缺口，赶在敌军之前回防金色基地。三张战区地图、三种敌方坦克和五种补给，都装在一个双击就能玩的网页里。

[下载游戏 ZIP](https://github.com/yuehua-meng/battle-city-modern/archive/refs/heads/main.zip) · [GitHub 仓库](https://github.com/yuehua-meng/battle-city-modern) · [Gitee 仓库](https://gitee.com/kongbaiblank/battle-city-modern) · [MIT 许可证](LICENSE)

![实机画面：玩家坦克穿过边境前哨，右侧面板显示基地耐久、坦克装甲和实时雷达。](docs/images/battlefield.png)

## 第一局怎么玩

1. 下载并解压仓库，双击 **`index.html`**，点击「开始行动」。游戏默认中文，顶栏的 **English / 中文** 按钮可随时切换语言；下次用同一浏览器打开时会沿用你的选择。
2. 用 **WASD / 方向键**移动，**按住空格**连射。手机上用左侧摇杆移动，右侧按钮开火。
3. 守住地图下方的金色基地。清空敌军后进入下一关，分数、剩余生命和火力等级会随你转场。

| 战区 | 地形与打法 |
| --- | --- |
| **01 · 边境前哨** | 西侧水道能挡住坦克，炮弹却能飞过去。隔岸射击，也要留意对岸的炮口。 |
| **02 · 冻土走廊** | 冰面会保留惯性。驶向掩体时提前松键，给自己留出刹车距离。 |
| **03 · 熔铁防线** | 钢板和砖墙切分街区。先打穿砖墙建立射线，升到三级火力后再从钢板开路。 |

### 扛得住几炮？

**基地有 100 点耐久，敌弹每炮扣 2 点。** 玩家有三条命，每辆坦克有 **5 点装甲**。护盾生效时可以挡下伤害。进入下一战区时，基地和当前坦克都会修满。

击毁闪烁的敌车会触发补给，地图也会定时补给。**星星**提升火力，**护盾**提供 8 秒保护，**铁锹**给基地换上 12 秒钢墙。敌人围上来时，**时钟**能冻结敌军 6 秒，**炸弹**则能清除当前场上的敌车。

| 暂停 / 继续 | 重开当前战区 | 静音 / 恢复 |
| :---: | :---: | :---: |
| `P` 或 `Esc` | `R` | `M` |

## 打开引擎盖

地砖纹理、履带、炮弹拖尾和雷达都由 Canvas 2D 绘制，开炮声和爆炸声由 Web Audio 实时合成。游戏逻辑以 **60 Hz 固定步长**更新，画布按设备像素比缩放，最高分保存在浏览器的 `localStorage` 中。

| 想改什么 | 从哪里开始 |
| --- | --- |
| 自制战区、调整掩体 | [地图布局与地形规则](src/map.ts) |
| 调整血量、敌人寻路和道具 | [游戏引擎](src/engine.ts) |
| 改坦克外观、爆炸或音色 | [渲染器](src/renderer.ts) · [粒子系统](src/particles.ts) · [声音合成器](src/audio.ts) |
| 自定义键位、摇杆或 HUD | [输入与界面](src/main.ts) |

仓库自带编译好的 `game.js`。修改 TypeScript 源码后，在项目根目录用 TypeScript 5.9 或兼容版本构建，再用 Node.js 运行回归测试。

```sh
tsc -p tsconfig.json
node --test tests/engine.test.cjs
```

想通过本地 HTTP 预览时，运行 `python -m http.server 8000 --bind 127.0.0.1`，再在浏览器打开 `http://127.0.0.1:8000/`。
