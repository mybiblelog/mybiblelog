import { describe, it, expect, vi, beforeEach } from 'vitest';

// Exercises the plugin's hook wiring: the rendered document and the CSP header
// must carry the same nonce. The real Nitro runtime isn't loadable under
// vitest, so the plugin's h3/Nitro imports are mocked.
const { setResponseHeadersMock } = vi.hoisted(() => ({ setResponseHeadersMock: vi.fn() }));

vi.mock('h3', () => ({ setResponseHeaders: setResponseHeadersMock }));
vi.mock('nitropack/runtime', () => ({
  defineNitroPlugin: (fn: unknown) => fn,
  useRuntimeConfig: () => ({ public: { gtag: { id: '' } } }),
}));

type Handler = (...args: never[]) => unknown;

async function loadHooks() {
  const { default: plugin } = await import('../../server/plugins/security-headers');
  const hooks: Record<string, Handler> = {};
  (plugin as unknown as (app: unknown) => void)({
    hooks: { hook: (name: string, cb: Handler) => { hooks[name] = cb; } },
  });
  return hooks as unknown as {
    'render:document': (document: { html: string }, extra: { event: unknown }) => void;
    'beforeResponse': (event: unknown) => void;
  };
}

function cspHeader(): string {
  const call = setResponseHeadersMock.mock.calls.find(([, headers]) => 'Content-Security-Policy' in headers);
  return call?.[1]['Content-Security-Policy'];
}

describe('security-headers plugin', () => {
  beforeEach(() => {
    setResponseHeadersMock.mockClear();
  });

  it('nonces the rendered document with the nonce the CSP header allows', async () => {
    const hooks = await loadHooks();
    const event = { context: {} as Record<string, unknown> };
    const document = { html: '<script>window.__NUXT__={}</script>' };

    hooks['render:document'](document, { event });
    hooks.beforeResponse(event);

    const nonce = document.html.match(/nonce="([^"]+)"/)?.[1];
    expect(nonce).toBeTruthy();
    expect(cspHeader()).toContain(`'nonce-${nonce}'`);
  });

  it('still sends a CSP for responses that are not rendered documents', async () => {
    const hooks = await loadHooks();
    hooks.beforeResponse({ context: {} });
    expect(cspHeader()).toMatch(/script-src 'self' 'nonce-[^']+'/);
  });
});
