import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    css: false,
    restoreMocks: true,
    pool: 'threads',
    maxWorkers: 3,
    testTimeout: 15_000,
    onConsoleLog: (log) => !log.includes('Reduced Motion enabled'),
    projects: [
      {
        extends: true,
        test: {
          name: 'dom',
          environment: 'jsdom',
          include: ['apps/*/src/**/*.test.{ts,tsx}', 'packages/ui/src/**/*.test.{ts,tsx}'],
          setupFiles: ['./vitest.setup.ts'],
          isolate: false,
        },
      },
      {
        extends: true,
        test: { name: 'node', environment: 'node', include: ['packages/api/src/**/*.test.ts'] },
      },
    ],
  },
});
