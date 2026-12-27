# threejs-playground

[中文](README_zh.md)

Small interactive three.js experiments: one repo, many demos. Started
2026-12-25 after a video comparing three.js and Blender for AI-generated
3D — AI writes code either way; three.js is the live-performance half
(interactive, in the browser, 60 fps), Blender the film-set half
(ray-traced, minutes per frame). This repo only does the live half.

Live: https://stoneskin.github.io/threejs-playground/

## Demos

| # | Demo | What it shows |
|---|------|---------------|
| 01 | [Glass cup](glass-cup.html) | LatheGeometry cup profile + `MeshPhysicalMaterial` transmission refraction; drink presets (water / whisky / lime soda), sliders for fill level, roughness, light angle; ice cycle, tap the cup for a clink and wobble |
| 02 | [Model viewer](model-viewer.html) | Drag in GLB/GLTF/OBJ/STL models (e.g. from image-to-3D generators) or an image (luminance relief plane, pseudo-3D); wireframe, auto-rotate, light/dark background; files stay in the browser |

## Run

```bash
npm install
npm run dev     # local dev server
npm run build   # typecheck + production build into dist/
```

## Adding a demo

1. Add `<name>.html` at the root and `src/<name>.ts` with the scene.
2. Register the HTML entry in `vite.config.ts` (`build.rollupOptions.input`).
3. Link it from `index.html` and add a row to the table above (both READMEs).

Stack: Vite + TypeScript + three.js, nothing else. Learning reference:
the official [three.js examples](https://threejs.org/examples/) — copy an
example, then change it.

## Deploy & cache

GitHub Pages serves the `gh-pages` branch (build output). After merging
to `main`, republish: `npm run build`, then push the contents of `dist/`
to `gh-pages`. Asset file names carry a content hash and the HTML sends
no-cache meta, so a fresh deploy is picked up without manual cache
clearing. Every page shows a version badge in the top-right corner
(`v<version> · built <time>`) — if the stamp does not change after a
deploy, the browser is still serving cache. Bump `version` in
`package.json` with each user-visible change.
