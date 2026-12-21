import { configDefaults, defineConfig } from 'vitest/config';
import { resolve } from 'path';
import vue from '@vitejs/plugin-vue';

// Nuxt 4 SFCs use `<i18n lang="json">` custom blocks for inline translations.
// `@vitejs/plugin-vue` has no handler for that block and the test runner does not
// need real translations (tests stub `useI18n`), so strip the block from raw SFC
// source before the Vue compiler runs.
const stripI18nBlock = {
  name: 'mbl-strip-i18n-block',
  enforce: 'pre' as const,
  transform(code: string, id: string) {
    if (id.endsWith('.vue') && code.includes('<i18n')) {
      return { code: code.replace(/<i18n[\s\S]*?<\/i18n>/g, ''), map: null };
    }
    return undefined;
  },
};

// Test files that exercise `import.meta.client`-only branches and so run
// under `vitest.client.config.ts` instead of this config.
export const CLIENT_TEST_FILES = [
  'test/plugins/http-client.test.ts',
  'test/middleware/close-open-editors-client.test.ts',
];

export default defineConfig({
  plugins: [stripI18nBlock, vue()],
  resolve: {
    alias: {
      // Nuxt config sets `srcDir: 'app/'`, so `~` and `@` resolve into app/.
      '~': resolve(__dirname, 'app'),
      '@': resolve(__dirname, 'app'),
      // Matches the alias in nuxt.config.ts so the workspace package resolves.
      '@mybiblelog/shared': resolve(__dirname, '../shared/index.ts'),
    },
    // Components/pages import siblings without a `.vue` extension, relying on
    // Nuxt/Vite resolution; mirror that for the test runner.
    extensions: ['.mjs', '.js', '.ts', '.jsx', '.tsx', '.json', '.vue'],
  },
  define: {
    // Nuxt inlines these; vitest does not. Default to the server branch so
    // client-only code paths (DOM/cookies/redirects) are skipped in unit tests.
    'import.meta.client': 'false',
    'import.meta.server': 'true',
    // Unit tests exercise the production branch; the dev-only suppression in
    // PwaPrompt.vue is verified by hand in `nuxt dev`.
    'import.meta.dev': 'false',
  },
  // The project tsconfig only references the configs `nuxt prepare` generates in
  // .nuxt/, and Vite's TS transform fails when they're missing. Unit tests don't
  // need Nuxt's generated types, so tsconfig lookup is turned off, and tests run
  // from a clean checkout. The top-level `tsconfig` option isn't enough, because
  // @vitejs/plugin-vue transforms SFC scripts with only `config.oxc`. Vite's
  // `OxcOptions` type leaves `tsconfig` out, but the transform receives it at
  // runtime. If that ever stops, every test fails with TSCONFIG_ERROR (it can't
  // fail silently).
  oxc: { tsconfig: false },
  test: {
    // Default to `node`; component tests opt into a DOM via a
    // `// @vitest-environment happy-dom` docblock at the top of the file.
    environment: 'node',
    include: ['test/**/*.test.ts'],
    // Client-only code paths need `import.meta.client: true`, which this
    // project can't provide (see the `define` block above); that coverage
    // lives in CLIENT_TEST_FILES, run separately via `vitest.client.config.ts`.
    // Exclude them here so they aren't also collected (and misleadingly
    // failing) under this server-context project.
    exclude: [...configDefaults.exclude, ...CLIENT_TEST_FILES],
    setupFiles: ['test/setup.ts'],
    clearMocks: true,
  },
});
