# 圣诞星夜

两棵可以打开的 3D 圣诞树，部署在 GitHub Pages 上。推送 `main` 后页面会自动更新。

| | 公主版 | 空白版 |
| --- | --- | --- |
| 地址 | [davidxu1209.github.io/pink-christmas-tree](https://davidxu1209.github.io/pink-christmas-tree/) | [blank.html](https://davidxu1209.github.io/pink-christmas-tree/blank.html) |
| 页面 | `index.html` | `blank.html` |
| 树 | 樱花粉 | 翠绿 |
| 夜空 | 深夜蓝与樱色极光 | 自然的蓝绿夜空 |
| 烟花 | 从雪地升起的多种礼花 | 普通烟花 |
| 树下 | 小湖与七封信 | 雪地与七封写给「你」的信 |
| 脚本包 | `dist/app.bundle.js` | `dist/app.blank.bundle.js` |

两版的信、宠物台词和画面是分开打包的。空白版不要写进公主版里的称呼和私事。

配乐是公有领域的《铃儿响叮当》（`assets/blank-carol.wav`）。定制抽屉里也可以换成本地音频，或改成电子八音盒。

## 怎么看

手机和电脑都能直接打开上面的地址。点开场信封，树会聚起来，烟花随后升起。点树下的礼盒读信。

微信会把旧页面缓存很久。更新后要完全关掉微信再打开，地址后面的 `?v=` 就是用来绕过这份缓存的。

隔空手势需要摄像头，只能在 `http://localhost:5200` 或 HTTPS 下用。直接双击 HTML 走 `file://` 时，手势按钮会藏起来，树和信仍然能看。

## 本地打开

需要 Node.js。

双击 `启动浪漫圣诞树.bat`，或在项目目录执行：

```bash
node server.mjs
```

然后打开：

- 公主版：http://localhost:5200/
- 空白版：http://localhost:5200/blank.html

服务只监听本机 `127.0.0.1`，端口可用环境变量 `PORT` 改，默认 `5200`。

## 页面上能做什么

- 底部栏：重播运镜、音乐、烟花、信、树的形态（圣诞树 / 星河 / 爱心 / 回忆）、隔空手势。
- 定制：电脑按 `Shift+E`，手机点底部「定制」。可以改辉光、雪、烟花频率、标题、七封信，信会记在浏览器本地。
- `H`：藏起界面。信打开时，左右方向键翻信，`Esc` 关闭。
- 鼠标拖动可以转视角。点月亮可以召一辆雪橇。
- 定制里可以挂自己的照片，或保存一张截图。

## 改完怎么打包

两版共用 `js/main.js`，内容分别来自 `js/site-princess.js` 和 `js/site-blank.js`。不要让打包去读 `js/site-config.js`，那个文件只再导出公主版，两站会串内容。

```bash
node build.mjs
```

打包完成后，把 `index.html`、`blank.html` 里 `style.css` 和对应脚本的 `?v=` 加一，再提交并推到 `main`。

## 目录

```
index.html / blank.html     两个入口
css/style.css               共用样式，公主色只写在 data-site="princess" 下
js/site-princess.js         公主版文案
js/site-blank.js            空白版文案
js/main.js                  场景、灯光、镜头
js/tree.js js/sky.js        树和夜空
js/fireworks.js js/gifts.js 烟花、礼盒
js/pets.js js/calligraphy.js 宠物、立体标题
js/audio.js                 音乐能量
dist/                       已经打好的页面脚本
libs/                       Three.js 与 MediaPipe，随仓库离线使用
assets/blank-carol.wav      《铃儿响叮当》
server.mjs                  本地静态服务
```

## 第三方

- [Three.js](https://github.com/mrdoob/three.js)（MIT），放在 `libs/three`。
- MediaPipe Tasks Vision，用于隔空手势，放在 `libs/mediapipe`。
