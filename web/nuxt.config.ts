import { execSync } from 'node:child_process';
import { resolve } from 'node:path';
import { config as loadEnv } from 'dotenv';
import { locales as sharedLocales, getLocaleCodes } from '../shared/platform/i18n.ts';

loadEnv({
  path: resolve(import.meta.dirname, '../.env'),
  quiet: true,
});

// The web app's version is the short git SHA it was built from. Heroku exposes
// the commit as SOURCE_VERSION during the build (and has no .git there); local
// builds fall back to git, then to 'dev'. Baked in at build time and sent as
// `X-App-Version` (see `app/plugins/http.ts`).
const resolveAppVersion = (): string => {
  if (process.env.SOURCE_VERSION) {
    return process.env.SOURCE_VERSION.slice(0, 7);
  }
  try {
    return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  }
  catch {
    return 'dev';
  }
};

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  future: {
    compatibilityVersion: 5,
  },

  // All app source files live in app/
  srcDir: 'app/',

  // Global CSS
  css: ['~/assets/css/main.css'],

  postcss: {
    plugins: {
      'postcss-mixins': { mixinsDir: resolve(import.meta.dirname, 'app/assets/css/mixins') },
    },
  },

  // Dev server port. NUXT_PORT comes from the root .env so a git worktree can
  // move off 3000 (see scripts/worktree-env.mjs); the root .env is loaded at
  // the top of this file, which the nuxt CLI's own env handling can't see.
  devServer: {
    port: Number(process.env.NUXT_PORT) || 3000,
  },

  // Page transitions matching the original app
  app: {
    pageTransition: { name: 'page', mode: 'out-in', duration: 100 },
  },

  // Runtime config — public values are exposed to the client
  runtimeConfig: {
    public: {
      siteUrl: process.env.SITE_URL || '',
      requireEmailVerification: process.env.REQUIRE_EMAIL_VERIFICATION !== 'false',
      locales: getLocaleCodes(),
      appVersion: resolveAppVersion(),
    },
  },

  // API proxy: forward /api/* to the Express backend. External /api requests
  // never reach Nitro in the single-process production topology (the launcher
  // dispatches them straight to the Express app), but SSR-internal fetches of
  // '/api/**' route through Nitro's internal router and DO hit this rule — the
  // launcher keeps a loopback Express listener on API_PORT as its target. The
  // same rule also serves the legacy two-process topology
  // (`npm run start:legacy`), so rollback is just a script flip.
  nitro: {
    routeRules: {
      '/api/**': {
        proxy: {
          to: `${process.env.API_BASE_URL || 'http://localhost:8080'}/api/**`,
          // Hand API redirects to the browser, as the production launcher does,
          // instead of following them server-side (which broke /api/docs → /api/docs/).
          fetchOptions: { redirect: 'manual' },
        },
      },
    },
  },

  // Production builds export a request handler (node-listener) instead of a
  // self-listening server, so the launcher can serve web + api on one port.
  // node-listener doesn't enable static asset serving (unlike node-server,
  // which sets it in the preset) — without serveStatic, /_nuxt/* falls through
  // to the SSR renderer and 404s.
  // TECH-DEBT(nitro-v3-migration): Nitro v3 has no node-listener; its
  // node-middleware preset exports `middleware` instead.
  $production: {
    nitro: {
      preset: 'node-listener',
      serveStatic: true,
    },
  },

  alias: {
    '@mybiblelog/shared': resolve(import.meta.dirname, '../shared/index.ts'),
  },

  modules: [
    '@pinia/nuxt',
    '@nuxtjs/i18n',
    '@nuxt/content',
    '@vite-pwa/nuxt',
    'nuxt-gtag',
  ],

  content: {
    // Content directory at project root (web/content)
    renderer: {
      anchorLinks: false,
    },
  },

  // Empty id no-ops (no script injected, no CSP widening needed) — see
  // server/utils/security-headers.ts's `analyticsEnabled` flag, which reads
  // this same id off runtimeConfig.public.gtag.
  gtag: {
    id: process.env.GA_MEASUREMENT_ID || '',
    // Page views are sent manually — see app/plugins/analytics.client.ts.
    config: {
      send_page_view: false,
    },
  },

  i18n: {
    baseUrl: process.env.SITE_URL,
    locales: sharedLocales.map(({ code, name }) => ({ code, name })),
    defaultLocale: 'en',
    strategy: 'prefix_except_default',
    detectBrowserLanguage: {
      useCookie: true,
      cookieKey: 'i18n_redirected',
      alwaysRedirect: true,
      redirectOn: 'root',
    },
    experimental: {
      // One regex route per page for the six prefixed locales
      // (`/:locale(de|es|...)/faq`) instead of a copy per locale. That shrinks
      // the client route table from ~210 records to ~65. App code never reads
      // locale-suffixed route names (`faq___de`), which these routes don't have.
      compactRoutes: true,
    },
  },

  pwa: {
    // 'prompt' keeps needRefresh pending until the user clicks Reload in the
    // PwaPrompt component, rather than silently reloading on every SW update.
    registerType: 'prompt',
    // Generate the icon set (192/512/maskable/apple-touch) from public/icon.png
    // via pwa-assets.config.ts, and auto-inject manifest icons + apple head links.
    pwaAssets: {
      config: true,
    },
    manifest: {
      name: 'My Bible Log',
      short_name: 'My Bible Log',
      lang: 'en',
      display: 'standalone',
      start_url: '/?standalone=true',
      background_color: '#ffffff',
      theme_color: '#0099FF',
    },
    // Enables $pwa.showInstallPrompt / $pwa.install() for the install button.
    client: {
      installPrompt: true,
    },
    // Serve the manifest + service worker in `nuxt dev` so the PWA is testable
    // without a production build. The dev worker is also /sw.js and gets the
    // same runtimeCaching as production.
    devOptions: {
      enabled: true,
      suppressWarnings: true,
      navigateFallback: '/',
    },
    generateSW: {
      navigateFallback: null,
      globPatterns: [],
      runtimeCaching: [
        // Workbox matches these in order and stops at the first hit, so this
        // must precede the catch-all below: API responses carry per-user data
        // (auth/session, notes, settings) and must never land in Cache
        // Storage, or a signed-out shared device could still read them.
        // Same-origin RegExp routes are tested against the full `url.href`
        // (unanchored), so this doesn't need a leading `^` — see
        // workbox-routing's RegExpRoute.
        {
          urlPattern: /\/api\//,
          handler: 'NetworkOnly',
        },
        {
          urlPattern: /^https?:\/\/.*/i,
          handler: 'NetworkFirst',
          options: {
            cacheName: 'my-bible-log-cache',
            cacheableResponse: {
              statuses: [0, 200],
            },
          },
        },
      ],
    },
  },

  hooks: {
    // The design-system showcase is a development tool: keep it out of
    // production builds so it is never crawled or shipped to users.
    'pages:extend': (pages) => {
      if (process.env.NODE_ENV !== 'production') { return; }
      const index = pages.findIndex(page => page.file?.endsWith('/pages/design-system.vue'));
      if (index !== -1) { pages.splice(index, 1); }
    },
    // The default layout loads its popups on first open and prefetches them
    // itself for signed-in users (app/layouts/default.vue). Nuxt would otherwise
    // add a <link rel="prefetch"> for every one, and anonymous visitors, who
    // rarely open any, would download them all anyway.
    // That covers the popups' shared chunks and CSS too, which have their own
    // manifest entries. Pages are unaffected: <NuxtLink> prefetches their chunks
    // at runtime, not through these hints.
    'build:manifest': (manifest) => {
      const queue = Object.keys(manifest).filter(key => manifest[key]?.src?.startsWith('components/popups/'));
      const seen = new Set<string>();
      while (queue.length) {
        const key = queue.pop()!;
        const chunk = manifest[key];
        if (!chunk || seen.has(key) || chunk.isEntry) { continue; }
        seen.add(key);
        chunk.prefetch = false;
        queue.push(...(chunk.imports ?? []), ...(chunk.css ?? []), ...(chunk.assets ?? []));
      }
    },
    // @vite-pwa/nuxt appends `**/_payload.json` to globPatterns whenever any
    // route is prerendered. Here the only one is @nuxt/content's SQL dump, which
    // has no payload, so the glob never matches and the build fails on
    // workbox's strict glob check. Precaching is off anyway (`globPatterns: []`).
    // TECH-DEBT(vite-pwa-payload-glob): drop once the module adds the glob only
    // for prerendered pages.
    'pwa:beforeBuildServiceWorker': (options) => {
      options.generateSW.globPatterns = options.generateSW.globPatterns?.filter(pattern => pattern !== '**/_payload.json');
    },
  },

  vite: {
    // Pre-bundle deps Vite would otherwise discover at runtime, which makes the
    // dev server reload the page; a reload mid-interaction drops clicks, so e2e
    // tests on a cold dev server flake. Vite keys these by exact specifier: list
    // each one the way the code imports it (shared/ uses `.js` suffixes; app code
    // mostly does not). The Shiki/MDC set comes from @nuxt/content's highlighter,
    // imported on the first render after a fresh `.nuxt`.
    optimizeDeps: {
      include: [
        '@shikijs/core',
        '@shikijs/engine-javascript',
        '@shikijs/engine-oniguruma',
        '@shikijs/langs/css',
        '@shikijs/langs/html',
        '@shikijs/langs/javascript',
        '@shikijs/langs/json',
        '@shikijs/langs/jsx',
        '@shikijs/langs/markdown',
        '@shikijs/langs/mdc',
        '@shikijs/langs/shellscript',
        '@shikijs/langs/tsx',
        '@shikijs/langs/typescript',
        '@shikijs/langs/vue',
        '@shikijs/langs/yaml',
        '@shikijs/themes/github-dark',
        '@shikijs/themes/github-light',
        '@shikijs/transformers',
        '@vite-pwa/workbox-window',
        'dayjs',
        'dayjs/locale/de.js',
        'dayjs/locale/es.js',
        'dayjs/locale/fr.js',
        'dayjs/locale/ko.js',
        'dayjs/locale/pt.js',
        'dayjs/locale/uk.js',
        'dayjs/plugin/customParseFormat',
        'dayjs/plugin/duration.js',
        'dayjs/plugin/localizedFormat',
        'dayjs/plugin/relativeTime',
        'dayjs/plugin/relativeTime.js',
        'dayjs/plugin/weekday.js',
        'remark-emoji',
        'shiki/wasm',
      ],
    },
    build: {
      // modulepreload is supported by 96%+ of browsers; the polyfill isn't worth
      // the sourcemap warning it generates
      modulePreload: { polyfill: false },
    },
  },

  // Disable telemetry
  telemetry: false,

  // Since Nuxt 4.7, DevTools is a separate install (`@nuxt/devtools`, a web
  // devDependency). Without it, Nuxt injects `@nuxt/devtools-onboard` in dev,
  // whose hidden `role="dialog"` panel makes e2e `getByRole('dialog')` lookups
  // match two elements. Keep the package installed, or set `enabled: false`.
  devtools: { enabled: true },

  // Exactly one copy of `vue` must be installed. With two (e.g. Nuxt requiring a
  // newer Vue than the hoisted one, so npm nests a second copy under nuxt/), the
  // Nitro trace splits them into .nitro/vue@x and leaves a top-level `vue/`
  // without index.mjs: every SSR route 500s with ERR_MODULE_NOT_FOUND, and with
  // `externalVue: false` Pinia lands on the other copy (`nuxtApp.$pinia`
  // undefined). Only the built server shows it; `nuxt dev` is unaffected. When
  // upgrading Nuxt, raise web/package.json's `vue` and `@vue/server-renderer`
  // ranges to Nuxt's own `vue` requirement (`npm view nuxt dependencies.vue`)
  // and check `npm ls vue` shows a single version.
  //
  // Two 4.5 features are settled as "no":
  //
  // `experimental.ssrStreaming` — streaming commits status and headers with the
  // first byte, which breaks server/plugins/security-headers.ts: it nonces the
  // whole document in `render:document`, which never fires for a streamed
  // response, and sets the CSP header in `beforeResponse`, long after those
  // bytes are gone. Un-nonced hydration scripts would then be blocked outright,
  // since nonce-aware browsers ignore the `'unsafe-inline'` fallback. Content
  // pages also redirect (index.vue) and throw 404s ([slug].vue) after an await,
  // neither of which can reach the client mid-stream — and crawlers, the audience
  // those pages exist for, are excluded from streaming anyway.
  //
  // `builder: 'rspack'` — @vite-pwa/nuxt wraps vite-plugin-pwa and is Vite-only,
  // so switching builders silently drops the manifest and service worker.
  experimental: {
    // Enable AsyncLocalStorage for SSR context propagation across concurrent requests.
    // Without this, useNuxtApp() calls inside async store actions fail when multiple
    // requests run concurrently (Playwright fullyParallel) because the synchronous
    // unctx context stack is a shared global that gets corrupted across async boundaries.
    asyncContext: true,
  },
});
