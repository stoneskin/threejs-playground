import { defineConfig } from 'vite';

// Multi-page: one HTML entry per demo. Add a demo by adding its HTML
// file here and a link on index.html.
export default defineConfig({
  // Relative asset paths so the build works under the GitHub Pages
  // project subpath (/threejs-playground/) and anywhere else.
  base: './',
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        glassCup: 'glass-cup.html',
      },
    },
  },
});
