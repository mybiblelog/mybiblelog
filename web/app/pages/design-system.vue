<template>
  <div class="ds" data-testid="design-system">
    <div class="content-column content-column--wide">
      <h1 class="mbl-title mbl-title--2">
        Design system
      </h1>
      <p class="mbl-subtitle">
        Every token and shared <code>mbl-*</code> class, rendered from the live stylesheets. Dev-only route.
      </p>

      <div ref="toolbar" class="ds-toolbar">
        <div class="ds-controls" data-testid="ds-controls">
          <div class="mbl-field mbl-field--addons">
            <div class="mbl-control">
              <label class="mbl-button mbl-button--static mbl-button--sm" for="ds-theme">Theme</label>
            </div>
            <div class="mbl-control">
              <div class="mbl-select mbl-select--sm">
                <select id="ds-theme" v-model="theme">
                  <option value="light">
                    Light
                  </option>
                  <option value="dark">
                    Dark
                  </option>
                </select>
              </div>
            </div>
          </div>
          <div class="mbl-field mbl-field--addons">
            <div class="mbl-control">
              <label class="mbl-button mbl-button--static mbl-button--sm" for="ds-font">Font</label>
            </div>
            <div class="mbl-control">
              <div class="mbl-select mbl-select--sm">
                <select id="ds-font" v-model="font">
                  <option v-for="(option, key) in FONT_OPTIONS" :key="key" :value="key">
                    {{ option.label }}
                  </option>
                </select>
              </div>
            </div>
          </div>
          <label class="mbl-checkbox">
            <input v-model="proposed" type="checkbox">
            Proposed forms
          </label>
        </div>
        <nav class="ds-toc" aria-label="Sections">
          <a v-for="section in SECTIONS" :key="section.id" :href="`#${section.id}`">{{ section.label }}</a>
        </nav>
      </div>

      <!-- Resolves any color token to rgb() under the active theme. -->
      <span ref="probe" class="ds-probe" aria-hidden="true" />

      <ds-color-section :tokens="tokens" :fill-pairs="fillPairs" />
      <ds-type-section :font="font" @select-font="font = $event" />
      <ds-space-section :tokens="tokens" />
      <ds-shape-section :tokens="tokens" />
      <ds-buttons-section />
      <ds-forms-section />
      <ds-form-proposal-section :refresh-key="refreshKey" />
      <ds-surfaces-section />
      <ds-components-section />
      <ds-tokens-section :tokens="tokens" />
    </div>
  </div>
</template>

<script setup lang="ts">
// Dev-only showcase of the web design system (nuxt.config.ts removes the route
// from production builds). Copy is internal, so it is not translated.
import DsButtonsSection from '~/components/design-system/DsButtonsSection.vue';
import DsColorSection from '~/components/design-system/DsColorSection.vue';
import DsComponentsSection from '~/components/design-system/DsComponentsSection.vue';
import DsFormProposalSection from '~/components/design-system/DsFormProposalSection.vue';
import DsFormsSection from '~/components/design-system/DsFormsSection.vue';
import DsShapeSection from '~/components/design-system/DsShapeSection.vue';
import DsSpaceSection from '~/components/design-system/DsSpaceSection.vue';
import DsSurfacesSection from '~/components/design-system/DsSurfacesSection.vue';
import DsTokensSection from '~/components/design-system/DsTokensSection.vue';
import DsTypeSection from '~/components/design-system/DsTypeSection.vue';
import proposedCss from '~/assets/css/proposed/form-controls.css?raw';
import { buildFontCss, colorPairContrast, FONT_OPTIONS, GOOGLE_FONTS_HREF, readTokens, scopeProposedCss } from '~/helpers/design-system';
import type { FontKey, Token } from '~/helpers/design-system';
import { useThemeStore } from '~/stores/theme';

const SECTIONS = [
  { id: 'color', label: 'Color' },
  { id: 'type', label: 'Typography' },
  { id: 'space', label: 'Spacing' },
  { id: 'shape', label: 'Radius & elevation' },
  { id: 'buttons', label: 'Buttons' },
  { id: 'forms', label: 'Forms' },
  { id: 'form-proposal', label: 'Form proposal' },
  { id: 'surfaces', label: 'Surfaces' },
  { id: 'components', label: 'Components' },
  { id: 'tokens', label: 'All tokens' },
];

const FILL_PAIRS = [
  { label: 'Primary button', bg: '--primary-color', fg: '--mbl-on-accent' },
  { label: 'Glow button, proposed primary', bg: '--secondary-color', fg: '--mbl-on-accent' },
  { label: 'Link-bright (editor preview)', bg: '--mbl-link-bright', fg: '--mbl-on-accent' },
  { label: 'Danger button', bg: '--mbl-danger', fg: '--mbl-on-accent' },
  { label: 'Info notification', bg: '--mbl-notification-info-bg', fg: '--mbl-notification-info-fg' },
  { label: 'Success notification', bg: '--mbl-notification-success-bg', fg: '--mbl-notification-success-fg' },
  { label: 'Warning notification', bg: '--mbl-notification-warning-bg', fg: '--mbl-notification-warning-fg' },
  { label: 'Danger notification', bg: '--mbl-notification-danger-bg', fg: '--mbl-notification-danger-fg' },
];

const route = useRoute();
const themeStore = useThemeStore();
const query = reactive<Record<'theme' | 'font' | 'proposed', string | undefined>>({
  theme: route.query.theme?.toString(),
  font: route.query.font?.toString(),
  proposed: route.query.proposed?.toString(),
});

// Bypasses the router: a router.replace that drops an in-page #hash makes
// Nuxt's scrollBehavior jump to the top of the page.
const setQuery = (key: keyof typeof query, value: string | undefined) => {
  query[key] = value;
  const url = new URL(window.location.href);
  if (value === undefined) { url.searchParams.delete(key); }
  else { url.searchParams.set(key, value); }
  window.history.replaceState(window.history.state, '', url);
};

const theme = computed({
  get: () => (query.theme === 'light' || query.theme === 'dark' ? query.theme : themeStore.resolvedTheme),
  set: value => setQuery('theme', value),
});
const font = computed({
  get: (): FontKey => (query.font && Object.hasOwn(FONT_OPTIONS, query.font) ? query.font as FontKey : 'system'),
  set: value => setQuery('font', value),
});
const proposed = computed({
  get: () => query.proposed === '1',
  set: value => setQuery('proposed', value ? '1' : undefined),
});

// Using the site's own theme switcher takes over from ?theme.
watch(() => themeStore.mode, () => setQuery('theme', undefined));

const mounted = ref(false);

// Everything below goes on <html>, not a wrapper, so the site nav and teleported
// dialogs are previewed too. Composite tokens (shadows, aliases) also resolve on
// :root, so a scoped data-theme would leave them light. Page-level head entries
// override the layout's, and nothing is written to the theme cookie.
useHead({
  title: 'Design system',
  meta: [{ name: 'robots', content: 'noindex' }],
  htmlAttrs: {
    'data-theme': theme,
    'style': () => `color-scheme: ${theme.value};`,
    'class': () => (proposed.value ? 'ds-next' : ''),
  },
  style: [
    { key: 'ds-proposed', innerHTML: scopeProposedCss(proposedCss) },
    { key: 'ds-font', innerHTML: () => (font.value === 'system' ? '' : buildFontCss(FONT_OPTIONS[font.value])) },
  ],
  // Client-only, so a slow or offline Google Fonts can't block the first render.
  link: () => (mounted.value ? [{ rel: 'stylesheet', href: GOOGLE_FONTS_HREF }] : []),
});

const probe = ref<HTMLElement | null>(null);
const toolbar = ref<HTMLElement | null>(null);
const tokens = ref<Token[]>([]);
const fillPairs = ref<Array<(typeof FILL_PAIRS)[number] & { ratio: number }>>([]);
const refreshKey = ref(0);

const refresh = () => {
  const element = probe.value;
  if (!element) { return; }
  tokens.value = readTokens(element);
  fillPairs.value = FILL_PAIRS.map(pair => ({ ...pair, ratio: colorPairContrast(element, pair.fg, pair.bg) }));
  refreshKey.value++;
};

// unhead patches <html> and <head> some time after nextTick, so watching the
// refs would read stale styles; observe the document instead.
let documentObserver: MutationObserver | null = null;
let toolbarObserver: ResizeObserver | null = null;

onMounted(() => {
  mounted.value = true;
  refresh();

  documentObserver = new MutationObserver(refresh);
  documentObserver.observe(document.documentElement, { attributeFilter: ['data-theme', 'class'] });
  document.fonts.addEventListener('loadingdone', refresh);

  toolbarObserver = new ResizeObserver(([entry]) => {
    document.documentElement.style.setProperty('--ds-toolbar-height', `${entry!.borderBoxSize[0]!.blockSize}px`);
  });
  toolbarObserver.observe(toolbar.value!);
});

onBeforeUnmount(() => {
  documentObserver?.disconnect();
  toolbarObserver?.disconnect();
  document.fonts.removeEventListener('loadingdone', refresh);
  document.documentElement.style.removeProperty('--ds-toolbar-height');
});
</script>

<!-- Unscoped so the section components share it; every selector is .ds- prefixed. -->
<style>
@media (prefers-reduced-motion: no-preference) {
  html:has(.ds) {
    scroll-behavior: smooth;
  }
}

.ds {
  min-height: 100vh;
}

/* ── Page chrome ── */
.ds-toolbar {
  position: sticky;
  top: var(--site-nav-height);

  /* Above showcased dropdowns (20) and select arrows (4), below the site nav (35+). */
  z-index: 30;
  background-color: var(--mbl-app-canvas-bg);
  border-bottom: 1px solid var(--mbl-border);
  padding-block: var(--mbl-space-xs);
  margin-bottom: var(--mbl-space-2xl);
}

.ds-controls {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: var(--mbl-space-xs) var(--mbl-space-md);
  margin-bottom: var(--mbl-space-xs);
}

.ds-toc {
  display: flex;
  font-size: 0.875rem;
  gap: var(--mbl-space-md);
  overflow-x: auto;
  white-space: nowrap;
}

.ds-controls .mbl-field {
  margin-bottom: 0;
}

.ds-section {
  border-top: 1px solid var(--mbl-border);
  padding-top: var(--mbl-space-2xl);
  margin-bottom: var(--mbl-space-3xl);
  scroll-margin-top: calc(var(--site-nav-height) + var(--ds-toolbar-height, 0px));
}

.ds-section > .mbl-title--6,
.ds-color-group > .mbl-title--6 {
  margin-top: var(--mbl-space-xl);
  margin-bottom: var(--mbl-space-sm);
}

.ds-note {
  color: var(--mbl-text-muted);
  font-size: 0.875rem;
  margin-bottom: var(--mbl-space-sm);
}

.ds-count {
  color: var(--mbl-text-muted);
  font-size: 0.75em;
  font-weight: 400;
}

.ds-probe {
  display: none;
}

.ds-flush {
  margin: 0;
}

.ds-stack {
  display: flex;
  flex-direction: column;
  gap: var(--mbl-space-md);
}

.ds-stack-sm {
  display: flex;
  flex-direction: column;
  gap: var(--mbl-space-xs);
}

.ds-grid-2 {
  display: grid;
  gap: var(--mbl-space-xl);
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  align-items: start;
}

.ds-tabular {
  font-variant-numeric: tabular-nums;
}

/* ── Color ── */
.ds-swatches {
  display: grid;
  gap: var(--mbl-space-sm);
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
}

.ds-swatch {
  background-color: var(--mbl-bg);
  border-radius: var(--mbl-radius-lg);
  box-shadow: var(--mbl-shadow-card);
  overflow: hidden;
}

.ds-swatch__chip {
  height: 48px;
  border-bottom: 1px solid var(--mbl-border-soft);
}

.ds-swatch__meta {
  display: flex;
  flex-direction: column;
  padding: var(--mbl-space-xs);
  font-size: 0.75rem;
  line-height: 1.35;
}

.ds-swatch__name {
  background: none;
  color: var(--mbl-text);
  font-size: 0.75rem;
  padding: 0;
  overflow-wrap: anywhere;
}

.ds-swatch__value {
  color: var(--mbl-text-muted);
  font-family: monospace;
  font-size: 0.7rem;
  overflow-wrap: anywhere;
}

.ds-swatch__contrast {
  display: flex;
  gap: var(--mbl-space-xs);
  margin-top: var(--mbl-space-3xs);
  font-variant-numeric: tabular-nums;
}

.ds-aa { color: var(--mbl-message-success-icon); }
.ds-aa-large { color: var(--mbl-warning-fg); }
.ds-fail { color: var(--mbl-danger); font-weight: 600; }

.ds-pairs {
  display: grid;
  gap: var(--mbl-space-sm);
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
}

.ds-pair {
  border-radius: var(--mbl-radius-lg);
  display: flex;
  flex-direction: column;
  padding: var(--mbl-space-sm) var(--mbl-space-md);
}

.ds-pair__ratio {
  font-size: 0.8rem;
  font-variant-numeric: tabular-nums;
  opacity: 0.9;
}

/* ── Type ── */
.ds-type-row {
  align-items: baseline;
  display: grid;
  gap: var(--mbl-space-md);
  grid-template-columns: 110px 1fr;
}

.ds-type-row__label {
  background: none;
  color: var(--mbl-text-muted);
  font-size: 0.75rem;
  padding: 0;
}

.ds-hero {
  font-size: var(--mbl-title-hero);
}

.ds-lead {
  font-size: var(--mbl-text-lead);
}

.ds-weights,
.ds-numerals {
  display: flex;
  flex-direction: column;
}

.ds-scripture {
  border-left: 3px solid var(--mbl-border);
  color: var(--mbl-text);
  font-size: 1.0625rem;
  line-height: 1.7;
  margin: var(--mbl-space-md) 0;
  padding-left: var(--mbl-space-md);
}

.ds-woj {
  color: var(--mbl-scripture-words-of-jesus);
}

/* ── Spacing / shape ── */
.ds-bar-row {
  align-items: center;
  display: grid;
  gap: var(--mbl-space-md);
  grid-template-columns: 90px auto 1fr;
  font-size: 0.8rem;
}

.ds-bar {
  background-color: var(--primary-color);
  border-radius: var(--mbl-radius-xs);
  display: block;
  height: 12px;
}

.ds-tiles {
  display: grid;
  gap: var(--mbl-space-md);
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  margin-bottom: var(--mbl-space-2xl);
}

.ds-tile {
  align-items: center;
  display: flex;
  flex-direction: column;
  gap: var(--mbl-space-2xs);
  font-size: 0.75rem;
  text-align: center;
}

.ds-tile code {
  background: none;
  color: var(--mbl-text);
  padding: 0;
}

.ds-tile__shape {
  background-color: var(--mbl-secondary-soft-20);
  border: 2px solid var(--secondary-color);
  height: 72px;
  width: 72px;
}

.ds-tile__shape--surface {
  background-color: var(--mbl-bg);
  border: none;
  border-radius: var(--mbl-radius-lg);
  margin-bottom: var(--mbl-space-xs);
}

/* ── Forms specimens ── */
.ds-inline-row {
  align-items: center;
  display: flex;
  gap: var(--mbl-space-xs);
  margin-bottom: var(--mbl-space-sm);
}

.ds-inline-row .mbl-input {
  max-width: 120px;
}

.ds-list-item {
  display: flex;
  justify-content: space-between;
}

.ds-dropdown-host {
  min-height: 190px;
}

.ds-token-table {
  font-size: 0.8rem;
}

.ds-token-table code {
  background: none;
  color: var(--mbl-text);
  padding: 0;
}

.ds-token-table__value {
  font-family: monospace;
  overflow-wrap: anywhere;
}

.ds-token-table caption {
  color: var(--mbl-text);
  font-weight: 600;
  padding-bottom: var(--mbl-space-xs);
  text-align: left;
}

.ds-doc-table {
  font-size: 0.875rem;
}

.ds-doc-table th,
.ds-doc-table td {
  min-width: 9rem;
}

.ds-code {
  border-radius: var(--mbl-radius-lg);
  font-size: 0.8rem;
  margin-block: var(--mbl-space-sm);
  max-height: 30rem;
  overflow: auto;
}

.ds-form-actions {
  margin-top: var(--mbl-space-xl);
}

.ds-editor {
  display: grid;
  gap: var(--mbl-space-md);
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
}

.ds-editor__wide {
  grid-column: 1 / -1;
}

/* ── Font candidates ── */
.ds-font-card {
  display: flex;
  flex-direction: column;
  gap: var(--mbl-space-sm);
}

.ds-font-card,
.ds-font-card .mbl-input,
.ds-font-card .mbl-button {
  font-family: var(--ds-ui) !important;
}

.ds-font-card__header {
  align-items: center;
  display: flex;
  justify-content: space-between;
}

.ds-font-card__display {
  color: var(--mbl-text);
  font-family: var(--ds-display);
  font-size: var(--mbl-title-4);
  font-weight: 600;
  line-height: 1.125;
}

.ds-font-card__reading {
  font-family: var(--ds-reading);
  font-size: 1.0625rem;
  line-height: 1.7;
}

/* ── Contained previews ── */

/* The transform makes this the containing block for position: fixed children. */
.ds-viewport {
  border-radius: var(--mbl-radius-card);
  height: 320px;
  overflow: hidden;
  position: relative;
  transform: translateZ(0);
}

.ds-viewport--busy-bar {
  border-radius: 0;
  height: 5px;
}

.ds-viewport--busy-bar .busy-bar {
  top: 0;
  width: 100%;
}

.ds-outlined {
  outline: 1px dashed var(--mbl-border-strong);
}

.ds-dropdown-right {
  float: right;
}

.ds-icons {
  color: var(--mbl-text);
  display: grid;
  gap: var(--mbl-space-sm);
  grid-template-columns: repeat(auto-fill, minmax(90px, 1fr));
}

.ds-icon {
  align-items: center;
  display: flex;
  flex-direction: column;
  font-size: 0.75rem;
  gap: var(--mbl-space-2xs);
}
</style>
