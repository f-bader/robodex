import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
    testTimeout: 15000,
    hookTimeout: 15000,
    // Run test files sequentially to avoid DB singleton conflicts
    fileParallelism: false,
    // Run tests within a file sequentially (DB state matters)
    sequence: {
      concurrent: false,
    },
  },
});
