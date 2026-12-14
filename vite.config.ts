import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  server: { host: true, port: 5173 },
  build: {
    rollupOptions: {
      input: {
        runner: resolve(import.meta.dirname, 'index.html'),
        spotter: resolve(import.meta.dirname, 'spotter.html'),
      },
    },
  },
});
