# threejs-playground

[English](README.md)

three.js 小实验集：一个仓，多个能拖能调的 demo。2026-12-25 起因于亚里那期
three.js 与 Blender 对比视频——AI 做 3D 全是写代码，three.js 是现场演出
那一半（能互动、浏览器里跑、每秒 60 帧），Blender 是电影片场那一半
（光线慢慢算、一帧几分钟）。这个仓只做能动的那一半。

在线玩：https://stoneskin.github.io/threejs-playground/

## Demo 列表

| # | Demo | 看什么 |
|---|------|--------|
| 01 | [玻璃杯](glass-cup.html) | LatheGeometry 旋杯壁剖面 + `MeshPhysicalMaterial` transmission 折射；清水/威士忌/青柠苏打切换，滑杆调水位、粗糙度、灯光角度；冰块循环，点杯子有敲击声和晃动 |
| 02 | [3D 查看器](model-viewer.html) | 拖入 GLB/GLTF/OBJ/STL 模型（图生 3D 的产物放这）或图片（亮度浮雕面，伪 3D）；线框、自动旋转、深浅背景；文件只在浏览器本地 |

## 运行

```bash
npm install
npm run dev     # 本地开发服务器
npm run build   # 类型检查 + 生产构建到 dist/
```

## 加一个 demo

1. 根目录加 `<name>.html`，场景代码放 `src/<name>.ts`。
2. 在 `vite.config.ts` 的 `build.rollupOptions.input` 里注册这个 HTML 入口。
3. `index.html` 加链接，上面表格加一行（两个 README 都加）。

技术栈：Vite + TypeScript + three.js，没别的。学习参照官方
[three.js examples](https://threejs.org/examples/)——抄一个例子，然后改它。

## 部署与缓存

GitHub Pages 托管 `gh-pages` 分支（构建产物）。merge 进 `main` 后重新
发布：`npm run build`，把 `dist/` 内容推到 `gh-pages`。资源文件名带
content hash，HTML 带 no-cache meta，新部署不用手动清缓存就能生效。
每页右上角有版本徽标（`v<版本> · built <时间>`）——部署后徽标没变，
就是浏览器还在给缓存。用户可见的改动记得 bump `package.json` 的
`version`。
