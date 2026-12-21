import { defineConfig, configDefaults } from 'vitest/config';

// HTTP-level suites: each drives the whole app (routing, middleware, cookies)
// through test/helpers.ts, against a real MongoDB. Everything else under test/
// (outside test/repositories) is a server-free unit test.
const integrationSuites = [
  'admin',
  'auth',
  'error-handling',
  'feedback',
  'log-entries',
  'mobile-app',
  'passage-notes',
  'passage-note-tags',
  'reading-goals',
  'reading-plan-enrollments',
  'reminders',
  'scripture',
  'settings',
  'sitemap',
].map((name) => `test/${name}.test.ts`);

export default defineConfig({
  test: {
    environment: 'node',
    // Suites in the integration and repositories projects share one database
    // each, and some make whole-collection assertions, so files run serially.
    fileParallelism: false,
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['test/**/*.test.ts'],
          exclude: [...configDefaults.exclude, 'test/repositories/**', ...integrationSuites],
          setupFiles: ['test/setup-env.ts'],
        },
      },
      {
        // In-process by default (needs only MongoDB); API_TEST_MODE=live sends
        // the same requests to a running API instead.
        extends: true,
        test: {
          name: 'integration',
          include: integrationSuites,
          setupFiles: ['test/setup-env.ts', 'test/integration-setup.ts'],
          globalSetup: ['test/integration-global-setup.ts'],
          testTimeout: 20000,
          hookTimeout: 30000,
        },
      },
      {
        // Repository tests talk to a dedicated MongoDB database; the setup file
        // redirects the data layer there before any test module imports config.
        extends: true,
        test: {
          name: 'repositories',
          include: ['test/repositories/**/*.test.ts'],
          setupFiles: ['test/repositories/setup.ts'],
          testTimeout: 20000,
          hookTimeout: 30000,
        },
      },
      {
        // The same repository suite against the in-memory backend; needs no MongoDB.
        extends: true,
        test: {
          name: 'repositories-memory',
          include: ['test/repositories/**/*.test.ts'],
          setupFiles: ['test/repositories/setup-memory.ts'],
        },
      },
    ],
  },
});
