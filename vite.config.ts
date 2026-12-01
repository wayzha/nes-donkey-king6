import { defineConfig } from 'vite';

export default defineConfig({
  root: '.',
  base: process.env.BASE_URL || '/',
  build: {
    outDir: 'dist',
    target: 'es2022',
  },
  server: {
    port: 3000,
  },
});
