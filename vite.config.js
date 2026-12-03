import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  root: resolve(process.cwd(), 'src/renderer'),
  base: './',
  build: {
    outDir: resolve(process.cwd(), 'dist'),
    emptyOutDir: true,
    sourcemap: false,
    rollupOptions: {
      input: resolve(process.cwd(), 'src/renderer/index.html')
    }
  }
});
