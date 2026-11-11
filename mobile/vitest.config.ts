import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Unit tests run in Node; mirror the tsconfig path aliases.
export default defineConfig({
  resolve: {
    alias: {
      '@apex/domain': fileURLToPath(new URL('../src/domain', import.meta.url)),
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: { include: ['src/**/*.test.ts'] },
});
