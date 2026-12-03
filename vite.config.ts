import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// 纯前端演示工程：全部数据来自 src/lib/mockApi.ts 的内存桩，不发起真实网络请求。
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { port: 5173 },
  preview: { port: 4173 },
  build: { outDir: 'dist', sourcemap: false },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/__tests__/**/*.spec.{ts,tsx}'],
    css: false,
    restoreMocks: true,
    testTimeout: 20000,
  },
});
