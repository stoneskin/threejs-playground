import { defineConfig } from 'vite';

// npm sets this from package.json when building via `npm run build`;
// avoids a @types/node dependency just to read the version here.
declare const process: { env: Record<string, string | undefined> };
const version = process.env.npm_package_version ?? '0.0.0';

// Multi-page: one HTML entry per demo. Add a demo by adding its HTML
// file here and a link on index.html.
export default defineConfig({
  // Relative asset paths so the build works under the GitHub Pages
  // project subpath (/threejs-playground/) and anywhere else.
  base: './',
  // Build stamp for the corner version badge (src/version.ts). Together
  // with content-hashed asset names and no-cache meta in the HTML, this
  // makes stale-cache pages visible instead of silently testing old JS.
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString().slice(0, 16).replace('T', ' ')),
  },
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        glassCup: 'glass-cup.html',
        modelViewer: 'model-viewer.html',
      },
      output: {
        // Explicit: hashed names are the cache-busting mechanism.
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
});
