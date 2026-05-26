import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

const clientRoot = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  // The root package owns npm scripts, while the Vite app lives in client/.
  // Pinning the Vite root here makes `npm run build` deterministic from repo root.
  root: clientRoot,
  plugins: [vue(), tailwindcss()],
  build: {
    // The production Express server serves client/dist, so every production
    // frontend change must land in this exact directory before `npm start`.
    outDir: 'dist',
    emptyOutDir: true,
  },
  server: {
    proxy: {
      '/api': 'http://localhost:5000',
      '/discord': 'http://localhost:5000',
    },
  },
})
