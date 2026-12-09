import { defineConfig } from 'vitest/config';

/**
 * Runs the repository suite against the in-memory backend (`DATA_STORE=memory`)
 * instead of MongoDB, so the same assertions check both implementations. Kept
 * standalone because mergeConfig would append, not replace, the Mongo setup file.
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/repositories/**/*.test.ts'],
    setupFiles: ['test/repositories/setup-memory.ts'],
    fileParallelism: false,
    testTimeout: 20000,
    hookTimeout: 30000,
  },
});
