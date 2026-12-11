import { randomBytes } from 'node:crypto';
import { setResponseHeaders } from 'h3';
import { defineNitroPlugin, useRuntimeConfig } from 'nitropack/runtime';
import { buildCsp, injectScriptNonce } from '../utils/security-headers';

// TECH-DEBT(nitro-v3-migration): Nitro plugins have no portable `nuxt/server`
// form yet; port these imports when moving to Nitro v3.

// Security response headers for Nuxt-served pages (HTML documents, page JS/CSS).
// The API sets its own Helmet/CSP (api/app.ts) but that only covers /api/**
// responses proxied through Nitro — everything Nitro renders/serves directly
// (SSR HTML, @nuxt/content pages, the PWA manifest/service worker) had no
// CSP or hardening headers at all.
//
// CSP is skipped in dev, matching redirect-ssl.ts: Vite HMR and Nuxt devtools
// rely on inline/eval'd client code and websocket connections that a
// production-strength CSP would block, and there is no attacker-facing
// surface to protect on a local dev server.
export default defineNitroPlugin((nitroApp) => {
  // Nonce the rendered document's inline scripts. Since Nuxt 4.7 the renderer
  // hands `beforeResponse` the page as encoded bytes, so this has to happen in
  // `render:document`, which receives the HTML as a string before encoding.
  // The nonce is kept on the event for the CSP header below.
  nitroApp.hooks.hook('render:document', (document, { event }) => {
    if (import.meta.dev) {
      return;
    }
    const nonce = randomBytes(16).toString('base64');
    event.context.cspNonce = nonce;
    document.html = injectScriptNonce(document.html, nonce);
  });

  nitroApp.hooks.hook('beforeResponse', (event) => {
    setResponseHeaders(event, {
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    });

    if (import.meta.dev) {
      return;
    }

    // Responses that aren't rendered documents have no inline scripts to
    // match, so any fresh nonce will do.
    const nonce: string = event.context.cspNonce ?? randomBytes(16).toString('base64');
    const analyticsEnabled = Boolean(useRuntimeConfig(event).public.gtag?.id);
    setResponseHeaders(event, {
      'Content-Security-Policy': buildCsp(nonce, analyticsEnabled),
      'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
    });
  });
});
