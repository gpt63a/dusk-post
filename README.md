# 晚风邮差 · Dusk Post

一个按键，五条航线，289 封散落在云海里的信。

![晚风邮差：小兔驾驶红色邮机飞过落日下的灯塔与群岛](art/cover.png)

## 起飞

用浏览器打开 `index.html`，点 **开始飞行**。游戏不需要注册、联网或安装运行时。

- **按住**屏幕、鼠标左键、空格、W 或方向键 ↑ 上升；**松开**下降。飞机会自动向前飞。
- 沿着金色信封的轨迹飞。穿过青色风环可加速、吸信，还能暂时穿过乌云。
- 遇到乌云只会减速并中断连收。每条航线不到一分钟，飞到终点就能获得一张明信片。收齐本关所有信件会盖上「全收集」邮戳。
- 在首页的**明信片**中可任选一站，随时重飞。Esc / P 暂停，M 开关声音。切换到其他标签页会自动暂停。

| 航线 | 信件 | 航线 | 信件 |
| --- | ---: | --- | ---: |
| 01 蜜橘湾 | 48 | 02 青柠群岛 | 54 |
| 03 蔷薇岬 | 58 | 04 星灯海 | 62 |
| 05 晨羽港 | 67 | 共计 | 289 |

明信片、最高收信数、最高连收和声音设置只保存在当前浏览器的本地存储中。换浏览器、换网址或清除存储后不会同步。存储不可用时仍能完整游玩本次会话。

## 开发与发布

原生 HTML、CSS、Canvas 2D 和 Web Audio。无包管理器、CDN、运行时依赖、在线字体或素材下载。标题字形、角色、岛屿、云层、明信片及乐谱由项目代码直接生成，游戏不收集玩家信息。

```sh
# 可选：从仓库根目录启动本地静态站
python -m http.server 8080 --bind 127.0.0.1

# 可选：用 Node.js 内置模块构建一个可离线传递的 HTML
node tools/build.mjs

# 在已提交、无改动的 Git 工作区生成纯静态发布目录和对应源码包
node tools/build.mjs --site
```

直接把 `dist/site/` 下的三个文件放到静态站点即可。也可以把 GitHub Pages 的发布源设为 `main` 分支根目录；所有资源使用相对路径，可以部署到子目录下。

| 文件 | 工作内容 |
| --- | --- |
| `src/flight.js` | 航线、惯性、碰撞、连收、减速和着陆；不依赖浏览器 |
| `src/game.js`、`src/game.css` | 输入、界面状态、存档、粒子和自适应布局 |
| `src/pixel.js`、`src/lettering.js` | 整数像素绘图、标题、图标 |
| `src/sprites.js`、`src/islands.js`、`src/world.js` | 小兔邮机、邮局、海岛与视差天空 |
| `src/audio.js` | 原创合成器、乐谱、场景切换与音效 |

## 验证

```sh
# Node.js 20+，无需安装 npm 包
node --test tests/flight.test.cjs tests/audio.test.cjs

# 可选：装有 Python Playwright 和 Chromium 时运行浏览器集成测试
python -B tests/browser.py
python -B tests/browser.py dist/Dusk-Post.html
```

浏览器测试使用独立的临时配置，覆盖桌面和模拟手机的按放、暂停、重开、五站收信与落地、明信片、存档和旋转屏幕。测试没有修改玩家坐标或分数。传入可选的第二个参数可将测试截图写入指定目录。

## License / 许可

本仓库中的游戏代码、图形、文字及配乐均采用 [MIT 许可证](LICENSE)。欢迎研究、修改和分发，请随副本保留版权声明和许可全文。

*Dusk Post is an original one-button pixel-art flight game. Hold to climb, release to descend. Collect envelopes on five routes and bring home hand-stamped postcards. Open `index.html` directly to play.*
