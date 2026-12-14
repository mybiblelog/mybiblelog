// Pure helpers for server/plugins/security-headers.ts, split out so they can
// be unit tested without a running Nitro instance (the Nitro runtime the
// plugin itself imports isn't loadable under plain vitest).

// `analyticsEnabled` only adds the GA4 script/beacon hosts when
// runtimeConfig.public.googleAnalytics4MeasurementId is actually set, so
// deployments that never configure GA don't widen the CSP for nothing.
export const buildCsp = (nonce: string, analyticsEnabled = false): string => [
  "default-src 'self'",
  // Vue's :style bindings and Nuxt's SSR critical-CSS block compile to
  // inline style attributes/tags at runtime — that content is never
  // attacker-controlled, so 'unsafe-inline' is an acceptable trade-off
  // here (mirrors api/app.ts's Helmet config).
  "style-src 'self' 'unsafe-inline'",
  // The 'unsafe-inline' fallback is ignored by any browser that honors the
  // nonce; it only serves browsers old enough not to support CSP3 nonces.
  //
  // 'wasm-unsafe-eval' is required by @nuxt/content v3: client-side route
  // changes resolve queryCollection() against a SQLite-WASM database in the
  // browser (server-rendered first loads use the Node connector and don't
  // need it), so without it every client-side navigation to a content page
  // dies on a WebAssembly.instantiate CompileError. It permits WASM
  // compilation only — unlike 'unsafe-eval' it does not re-enable eval() or
  // string-to-code for JavaScript.
  `script-src 'self' 'nonce-${nonce}' 'unsafe-inline' 'wasm-unsafe-eval'${analyticsEnabled ? ' https://www.googletagmanager.com' : ''}`,
  "img-src 'self' data:",
  "font-src 'self'",
  `connect-src 'self'${analyticsEnabled ? ' https://www.google-analytics.com https://www.googletagmanager.com' : ''}`,
  // Service worker registration (@vite-pwa/nuxt) falls back to default-src
  // per spec, but Safari/older browsers honor an explicit worker-src.
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "media-src 'self'",
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "base-uri 'self'",
].join('; ');

// Every inline script that executes needs the request's nonce, or CSP blocks
// it (nonce-aware browsers ignore the 'unsafe-inline' fallback). Nuxt has no
// built-in nonce support, so the rendered document is patched here rather than
// widening the CSP. Known inline scripts: Nuxt's bare
// `<script>window.__NUXT__=...` payload tag, its entry `<script type="importmap">`
// (without which every chunk importing `#entry` fails to load), and
// @vite-pwa/nuxt's `<script data-hid="vite-pwa-install-prompt">`.
//
// Matches `<script` tags with no `src` or `nonce`, whose `type` is absent or
// executable. Typed data blocks (application/json, application/ld+json) aren't
// governed by CSP and are left alone.
const EXECUTABLE_INLINE_SCRIPT_OPEN_TAG
  = /<script(?=[\s>])(?![^>]*\b(?:src|nonce)=)(?![^>]*\btype="(?!(?:module|importmap|text\/javascript|application\/javascript)")[^"]*")/g;

export const injectScriptNonce = (html: string, nonce: string): string =>
  html.replace(EXECUTABLE_INLINE_SCRIPT_OPEN_TAG, `<script nonce="${nonce}"`);
