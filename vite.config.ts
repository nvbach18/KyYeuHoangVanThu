import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: { target: 'es2022', cssCodeSplit: false },
  server: { port: 5173, strictPort: true },
});
