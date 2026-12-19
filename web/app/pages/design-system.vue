<template>
  <div
    class="ds"
    :class="{ 'ds--proposed': proposed, [`ds--font-${font}`]: true }"
    :style="{ '--ds-header-height': `${headerHeight}px` }"
    data-testid="design-system"
  >
    <div class="content-column content-column--wide">
      <header ref="header" class="ds-header">
        <h1 class="mbl-title mbl-title--2">
          Design system
        </h1>
        <p class="mbl-subtitle">
          Every token and shared <code>mbl-*</code> component, rendered live from
          <code>tokens.css</code> and <code>mbl/*.css</code>. Dev-only route.
        </p>
        <div class="ds-controls" data-testid="ds-controls">
          <div class="mbl-field mbl-field--addons">
            <div class="mbl-control">
              <span class="mbl-button mbl-button--static mbl-button--sm">Theme</span>
            </div>
            <div class="mbl-control">
              <div class="mbl-select mbl-select--sm">
                <select :value="theme" @change="setQuery({ theme: ($event.target as HTMLSelectElement).value })">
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
              <span class="mbl-button mbl-button--static mbl-button--sm">Font</span>
            </div>
            <div class="mbl-control">
              <div class="mbl-select mbl-select--sm">
                <select :value="font" @change="setQuery({ font: ($event.target as HTMLSelectElement).value })">
                  <option v-for="(option, key) in FONT_OPTIONS" :key="key" :value="key">
                    {{ option.label }}
                  </option>
                </select>
              </div>
            </div>
          </div>
          <label class="mbl-checkbox">
            <input type="checkbox" :checked="proposed" @change="setQuery({ proposed: proposed ? undefined : '1' })">
            Preview proposed form fixes
          </label>
        </div>
        <nav class="ds-toc">
          <a v-for="section in SECTIONS" :key="section.id" :href="`#${section.id}`">{{ section.label }}</a>
        </nav>
      </header>

      <!-- Probe element: resolves any color token to rgb() under the active theme. -->
      <span ref="probe" class="ds-probe" aria-hidden="true" />

      <!-- ─────────────────────────────── Color ─────────────────────────────── -->
      <section id="color" class="ds-section" data-testid="ds-color">
        <h2 class="mbl-title mbl-title--3">
          Color
        </h2>
        <p class="ds-note">
          Contrast ratios are WCAG 2 against white (<b>W</b>) and against the active surface <code>--mbl-bg</code> (<b>S</b>).
          AA needs 4.5 for body text, 3 for large text and UI.
        </p>
        <div v-for="group in colorGroups" :key="group.label" class="ds-color-group">
          <h3 class="mbl-title mbl-title--6">
            {{ group.label }} <span class="ds-count">{{ group.tokens.length }}</span>
          </h3>
          <div class="ds-swatches">
            <div v-for="token in group.tokens" :key="token.name" class="ds-swatch">
              <div class="ds-swatch__chip" :style="{ background: `var(${token.name})` }" />
              <div class="ds-swatch__meta">
                <code class="ds-swatch__name">{{ token.name.replace('--mbl-', '') }}</code>
                <span class="ds-swatch__value">{{ token.raw }}</span>
                <span class="ds-swatch__contrast">
                  <span :class="contrastClass(token.vsWhite)">W {{ token.vsWhite }}</span>
                  <span :class="contrastClass(token.vsSurface)">S {{ token.vsSurface }}</span>
                </span>
              </div>
            </div>
          </div>
        </div>

        <h3 class="mbl-title mbl-title--6">
          Text on brand &amp; status fills
        </h3>
        <div class="ds-pairs">
          <div v-for="pair in fillPairs" :key="pair.bg" class="ds-pair" :style="{ background: `var(${pair.bg})`, color: `var(${pair.fg})` }">
            <b>Aa</b> {{ pair.label }}
            <span class="ds-pair__ratio">{{ pair.ratio }}:1 {{ pair.ratio >= 4.5 ? 'AA' : pair.ratio >= 3 ? 'AA large' : 'fail' }}</span>
          </div>
        </div>
      </section>

      <!-- ──────────────────────────── Typography ──────────────────────────── -->
      <section id="type" class="ds-section" data-testid="ds-type">
        <h2 class="mbl-title mbl-title--3">
          Typography
        </h2>
        <p class="ds-note">
          Active family: <code>{{ activeFontFamily }}</code>
        </p>
        <div class="mbl-box ds-stack">
          <div v-for="n in 6" :key="n" class="ds-type-row">
            <code class="ds-type-row__label">title--{{ n }}</code>
            <div :class="['mbl-title', `mbl-title--${n}`]" class="ds-flush">
              Psalm 119:105 — a lamp to my feet
            </div>
          </div>
          <div class="ds-type-row">
            <code class="ds-type-row__label">title-hero</code>
            <div class="mbl-title ds-flush ds-hero">
              Read the whole Bible
            </div>
          </div>
          <div class="ds-type-row">
            <code class="ds-type-row__label">text-lead</code>
            <p class="ds-lead">
              Track every chapter you read, see your progress, and build a daily habit.
            </p>
          </div>
          <div class="ds-type-row">
            <code class="ds-type-row__label">subtitle</code>
            <p class="mbl-subtitle ds-flush">
              Your reading at a glance
            </p>
          </div>
          <div class="ds-type-row">
            <code class="ds-type-row__label">utilities</code>
            <p>
              <span class="mbl-text-muted">muted</span> ·
              <span class="mbl-text-small">small (0.85rem)</span> ·
              <span class="mbl-text-success">success</span> ·
              <span class="mbl-text-warning">warning</span> ·
              <span class="mbl-text-danger">danger</span> ·
              <strong>strong</strong> ·
              <a href="#type">link</a> ·
              <code>code</code>
            </p>
          </div>
          <div class="ds-type-row">
            <code class="ds-type-row__label">weights</code>
            <p class="ds-weights">
              <span v-for="w in [400, 500, 600, 700, 800]" :key="w" :style="{ fontWeight: w }">{{ w }} Genesis</span>
            </p>
          </div>
          <div class="ds-type-row">
            <code class="ds-type-row__label">numerals</code>
            <p class="ds-numerals">
              <span>proportional: 1,189 chapters · 31,102 verses · 11:11 · 0.68%</span>
              <span class="ds-tabular">tabular: 1,189 chapters · 31,102 verses · 11:11 · 0.68%</span>
            </p>
          </div>
        </div>

        <h3 class="mbl-title mbl-title--6">
          Prose (<code>.mbl-content</code>) with scripture
        </h3>
        <div class="mbl-box">
          <div class="mbl-content ds-prose">
            <h2>Why read the whole Bible?</h2>
            <p>
              Reading Scripture cover to cover gives you the full arc of the story. A steady pace of
              <strong>about four chapters a day</strong> gets you through in under a year.
              <a href="#type">Learn how goals work</a>.
            </p>
            <blockquote class="ds-scripture">
              <sup>1</sup> In the beginning was the Word, and the Word was with God, and the Word was God.
              <sup>2</sup> He was in the beginning with God.
              <span class="ds-woj">“I am the light of the world.”</span>
            </blockquote>
            <h3>Getting started</h3>
            <ul>
              <li>Pick a daily verse goal</li>
              <li>Log what you read</li>
            </ul>
          </div>
        </div>
      </section>

      <!-- ───────────────────────────── Spacing ───────────────────────────── -->
      <section id="space" class="ds-section" data-testid="ds-space">
        <h2 class="mbl-title mbl-title--3">
          Spacing
        </h2>
        <div class="mbl-box ds-stack-sm">
          <div v-for="token in spaceTokens" :key="token.name" class="ds-bar-row">
            <code>{{ token.name.replace('--mbl-', '') }}</code>
            <span class="ds-bar" :style="{ width: `var(${token.name})` }" />
            <span class="ds-swatch__value">{{ token.raw }}</span>
          </div>
        </div>
      </section>

      <!-- ────────────────────────── Shape & depth ────────────────────────── -->
      <section id="shape" class="ds-section" data-testid="ds-shape">
        <h2 class="mbl-title mbl-title--3">
          Radius
        </h2>
        <div class="ds-tiles">
          <div v-for="token in radiusTokens" :key="token.name" class="ds-tile">
            <div class="ds-tile__shape" :style="{ borderRadius: `var(${token.name})` }" />
            <code>{{ token.name.replace('--mbl-radius-', '') }}</code>
            <span class="ds-swatch__value">{{ token.raw }}</span>
          </div>
        </div>

        <h2 class="mbl-title mbl-title--3">
          Elevation
        </h2>
        <div class="ds-tiles">
          <div v-for="token in shadowTokens" :key="token.name" class="ds-tile">
            <div class="ds-tile__shape ds-tile__shape--surface" :style="{ boxShadow: `var(${token.name})` }" />
            <code>{{ token.name.replace('--mbl-', '') }}</code>
          </div>
        </div>
      </section>

      <!-- ───────────────────────────── Buttons ───────────────────────────── -->
      <section id="buttons" class="ds-section" data-testid="ds-buttons">
        <h2 class="mbl-title mbl-title--3">
          Buttons
        </h2>
        <div class="mbl-box ds-stack">
          <div v-for="size in ['mbl-button--sm', '', 'mbl-button--lg']" :key="size" class="mbl-button-group">
            <code class="ds-type-row__label">{{ size.replace('mbl-button--', '') || 'md' }}</code>
            <button v-for="variant in BUTTON_VARIANTS" :key="variant" type="button" :class="['mbl-button', variant, size]">
              {{ variant.replace('mbl-button--', '') || 'default' }}
            </button>
            <button type="button" :class="['mbl-button', 'mbl-button--icon', size]" aria-label="Add">
              +
            </button>
          </div>
          <div class="mbl-button-group">
            <code class="ds-type-row__label">states</code>
            <button type="button" class="mbl-button mbl-button--primary" disabled>
              disabled
            </button>
            <span class="mbl-button mbl-button--static">static</span>
            <button type="button" class="mbl-button mbl-button--glow">
              glow (marketing)
            </button>
            <button type="button" class="mbl-delete" aria-label="Close" />
            <button type="button" class="mbl-delete mbl-delete--sm" aria-label="Close" />
          </div>
        </div>
      </section>

      <!-- ────────────────────────────── Forms ────────────────────────────── -->
      <section id="forms" class="ds-section" data-testid="ds-forms">
        <h2 class="mbl-title mbl-title--3">
          Forms
        </h2>
        <p class="ds-note ds-note--proposed">
          Proposed: one <code>--mbl-radius-control</code> (12px) and one <code>--mbl-control-height</code> (2.5rem) shared by
          buttons, inputs, selects and file pickers; one <code>:focus-visible</code> ring; AA-contrast primary fill.
        </p>
        <div class="ds-grid-2">
          <div class="mbl-box" data-testid="ds-forms-fields">
            <div class="mbl-field">
              <label class="mbl-label" for="ds-email">Email</label>
              <div class="mbl-control">
                <input id="ds-email" class="mbl-input" type="email" placeholder="you@example.com">
              </div>
              <span class="mbl-help">We'll send a sign-in code here.</span>
            </div>
            <div class="mbl-field">
              <label class="mbl-label" for="ds-pw">Password</label>
              <div class="mbl-control">
                <input id="ds-pw" class="mbl-input mbl-input--danger" type="password" value="hunter2">
              </div>
              <span class="mbl-help mbl-help--danger">Password must be at least 8 characters.</span>
            </div>
            <div class="mbl-field">
              <label class="mbl-label" for="ds-version">Preferred Bible version</label>
              <div class="mbl-control">
                <div class="mbl-select">
                  <select id="ds-version">
                    <option>ESV</option>
                    <option>NIV</option>
                  </select>
                </div>
              </div>
            </div>
            <div class="mbl-field">
              <label class="mbl-label" for="ds-note">Note</label>
              <div class="mbl-control">
                <textarea id="ds-note" class="mbl-textarea" placeholder="What stood out to you?" />
              </div>
            </div>
            <div class="mbl-field">
              <label class="mbl-checkbox"><input type="checkbox" checked> Send me a daily reminder</label>
            </div>
            <div class="mbl-field">
              <label class="mbl-radio"><input type="radio" name="ds-sort" checked> Newest first</label>
              <label class="mbl-radio"><input type="radio" name="ds-sort"> Oldest first</label>
            </div>
            <div class="mbl-field">
              <div class="mbl-file">
                <label class="mbl-file__cta">
                  <input class="mbl-file__input" type="file">
                  Choose a file…
                </label>
              </div>
            </div>
            <div class="mbl-button-group">
              <button type="button" class="mbl-button mbl-button--primary">
                Save
              </button>
              <button type="button" class="mbl-button">
                Cancel
              </button>
            </div>
          </div>

          <div class="ds-stack">
            <div class="mbl-box" data-testid="ds-forms-rows">
              <h3 class="mbl-title mbl-title--6">
                Input + button rows
              </h3>
              <p class="ds-note">
                Addon row (joined)
              </p>
              <div class="mbl-field mbl-field--addons">
                <div class="mbl-control mbl-control--expanded">
                  <input class="mbl-input" placeholder="Search notes">
                </div>
                <div class="mbl-control">
                  <button type="button" class="mbl-button mbl-button--primary">
                    Search
                  </button>
                </div>
              </div>
              <p class="ds-note">
                Common real layout: field then action (e.g. log filters, daily goal)
              </p>
              <div class="ds-inline-row">
                <input class="mbl-input" type="number" value="86">
                <button type="button" class="mbl-button mbl-button--primary">
                  Update goal
                </button>
              </div>
              <div class="ds-inline-row">
                <div class="mbl-select">
                  <select><option>20 per page</option></select>
                </div>
                <button type="button" class="mbl-button">
                  Reset
                </button>
                <button type="button" class="mbl-button mbl-button--sm">
                  Small
                </button>
              </div>
              <p class="ds-note">
                Small addons
              </p>
              <div class="mbl-field mbl-field--addons">
                <div class="mbl-control">
                  <span class="mbl-button mbl-button--static mbl-button--sm">Sort</span>
                </div>
                <div class="mbl-control">
                  <div class="mbl-select mbl-select--sm">
                    <select><option>Newest</option></select>
                  </div>
                </div>
              </div>
            </div>

            <div class="mbl-box" data-testid="ds-forms-wild">
              <h3 class="mbl-title mbl-title--6">
                In the wild: log-entry editor (hand-rolled, bypasses <code>.mbl-input</code>)
              </h3>
              <div class="ds-floating">
                <div class="ds-floating__preview">
                  John 1:1–18
                </div>
                <div class="ds-floating__field">
                  <label>Date</label>
                  <input type="date" value="2026-12-11">
                </div>
                <div class="ds-floating__field">
                  <label>Book</label>
                  <select><option>John</option></select>
                </div>
                <div class="ds-floating__field">
                  <label>Start chapter</label>
                  <select><option>1</option></select>
                </div>
                <div class="ds-floating__field">
                  <label>Start verse</label>
                  <select><option>1</option></select>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- ───────────────────────── Surfaces & feedback ───────────────────────── -->
      <section id="surfaces" class="ds-section" data-testid="ds-surfaces">
        <h2 class="mbl-title mbl-title--3">
          Surfaces &amp; feedback
        </h2>
        <div class="ds-grid-2">
          <div class="ds-stack">
            <div class="mbl-card">
              <div class="mbl-card__content">
                <h3 class="mbl-title mbl-title--5">
                  Card
                </h3>
                <p>
                  <code>.mbl-card</code> + <code>__content</code>. Radius <code>--mbl-radius-card</code>.
                </p>
              </div>
            </div>
            <div class="mbl-card mbl-card--list-item ds-list-item">
              <span><b>Romans 8</b> · 39 verses</span>
              <span class="mbl-text-muted ds-tabular">Dec 11</span>
            </div>
            <div class="mbl-card mbl-card--list-item ds-list-item">
              <span><b>Psalm 23</b> · 6 verses</span>
              <span class="mbl-text-muted ds-tabular">Dec 10</span>
            </div>
            <a class="mbl-box" href="#surfaces">Interactive <code>a.mbl-box</code> — hover me</a>
            <div class="mbl-empty-state">
              <code>.mbl-empty-state</code> — No notes yet.
            </div>
          </div>
          <div class="ds-stack">
            <div class="mbl-message">
              <div class="mbl-message__header">
                Neutral message
              </div>
              <div class="mbl-message__body">
                Static footnote or caveat.
              </div>
            </div>
            <div class="mbl-message mbl-message--info">
              <div class="mbl-message__header">
                Info
              </div>
              <div class="mbl-message__body">
                Your reminder is set for 7:00 AM.
              </div>
            </div>
            <div class="mbl-message mbl-message--success">
              <div class="mbl-message__body">
                You finished the New Testament!
              </div>
            </div>
            <div v-for="tone in ['info', 'success', 'warning', 'danger']" :key="tone" :class="['mbl-notification', `mbl-notification--${tone}`]">
              <button type="button" class="mbl-delete" aria-label="Dismiss" />
              Notification — {{ tone }}
            </div>
          </div>
        </div>

        <h3 class="mbl-title mbl-title--6">
          Navigation, table, dropdown
        </h3>
        <div class="ds-grid-2">
          <div class="mbl-box">
            <div class="mbl-tabs">
              <ul>
                <li><a class="router-link-exact-active" href="#surfaces">Overview</a></li>
                <li><a href="#surfaces">Books</a></li>
                <li><a href="#surfaces">Trend</a></li>
              </ul>
            </div>
            <div class="mbl-table-wrap">
              <table class="mbl-table mbl-table--striped">
                <thead><tr><th>Book</th><th>Chapters</th><th>Read</th></tr></thead>
                <tbody>
                  <tr><td>Genesis</td><td class="ds-tabular">50</td><td class="ds-tabular">100%</td></tr>
                  <tr><td>Exodus</td><td class="ds-tabular">40</td><td class="ds-tabular">62%</td></tr>
                  <tr><td>Leviticus</td><td class="ds-tabular">27</td><td class="ds-tabular">11%</td></tr>
                </tbody>
              </table>
            </div>
          </div>
          <div class="mbl-box ds-dropdown-host">
            <div class="mbl-dropdown mbl-dropdown--active">
              <div class="mbl-dropdown__trigger">
                <button type="button" class="mbl-button">
                  Actions
                </button>
              </div>
              <div class="mbl-dropdown__menu">
                <div class="mbl-dropdown__content">
                  <a class="mbl-dropdown__item" href="#surfaces">Edit entry</a>
                  <a class="mbl-dropdown__item" href="#surfaces">Add note</a>
                  <a class="mbl-dropdown__item" href="#surfaces">Delete</a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- ─────────────────────────── All tokens ─────────────────────────── -->
      <section id="tokens" class="ds-section" data-testid="ds-tokens">
        <h2 class="mbl-title mbl-title--3">
          All custom properties <span class="ds-count">{{ allTokens.length }}</span>
        </h2>
        <div class="mbl-box">
          <div class="mbl-table-wrap">
            <table class="mbl-table mbl-table--narrow ds-token-table">
              <thead><tr><th>Token</th><th>Resolved value ({{ theme }})</th></tr></thead>
              <tbody>
                <tr v-for="token in allTokens" :key="token.name">
                  <td><code>{{ token.name }}</code></td>
                  <td class="ds-token-table__value">
                    {{ token.raw }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
// Dev-only showcase of the web design system (route removed from production
// builds in nuxt.config.ts). Token lists are read from the live stylesheets, so
// this page never needs updating when a token is added. Copy is internal, so it
// is not translated.

type FontKey = 'system' | 'inter' | 'source' | 'literata' | 'noto';

const FONT_OPTIONS: Record<FontKey, { label: string; families: Array<string> }> = {
  system: { label: 'System (current)', families: [] },
  inter: { label: 'Inter', families: ['Inter:opsz,wght@14..32,400..800'] },
  source: { label: 'Source Sans 3 + Source Serif 4', families: ['Source+Sans+3:wght@400..800', 'Source+Serif+4:opsz,wght@8..60,400..700'] },
  literata: { label: 'Nunito Sans + Literata', families: ['Nunito+Sans:opsz,wght@6..12,400..800', 'Literata:opsz,wght@7..72,400..700'] },
  noto: { label: 'Noto Sans + Noto Serif', families: ['Noto+Sans:wght@400..800', 'Noto+Serif:wght@400..700', 'Noto+Sans+KR:wght@400..700'] },
};

const SECTIONS = [
  { id: 'color', label: 'Color' },
  { id: 'type', label: 'Typography' },
  { id: 'space', label: 'Spacing' },
  { id: 'shape', label: 'Radius & elevation' },
  { id: 'buttons', label: 'Buttons' },
  { id: 'forms', label: 'Forms' },
  { id: 'surfaces', label: 'Surfaces' },
  { id: 'tokens', label: 'All tokens' },
];

const BUTTON_VARIANTS = ['', 'mbl-button--primary', 'mbl-button--light', 'mbl-button--danger', 'mbl-button--text'];

const COLOR_GROUPS: Array<{ label: string; match: RegExp }> = [
  { label: 'Brand primitives', match: /^--(primary|secondary|tertiary)-color/ },
  { label: 'Neutral ramp', match: /^--neutral-/ },
  { label: 'Text', match: /^--mbl-(text|on-accent|code|tab-active)/ },
  { label: 'Surfaces', match: /^--mbl-(app-canvas|bg|surface|scrim|busy|progress|tag-option|calendar)/ },
  { label: 'Borders', match: /^--mbl-border/ },
  { label: 'Links & blues', match: /^--mbl-(link|info$)/ },
  { label: 'Status', match: /^--mbl-(danger|success|warning|award|star|scripture)/ },
  { label: 'Message & notification', match: /^--mbl-(message|notification)-/ },
  { label: 'Translucent overlays & tints', match: /^--mbl-(overlay|primary-|secondary-|tertiary-)/ },
  { label: 'Data viz', match: /^--mbl-(heat|recency|chart)-/ },
];

const route = useRoute();
const query = reactive<Record<string, string | undefined>>({
  theme: route.query.theme?.toString(),
  font: route.query.font?.toString(),
  proposed: route.query.proposed?.toString(),
});

const theme = computed(() => (query.theme === 'dark' ? 'dark' : 'light'));
const font = computed<FontKey>(() => {
  const value = query.font ?? 'system';
  return value in FONT_OPTIONS ? value as FontKey : 'system';
});
const proposed = computed(() => query.proposed === '1');

// Bypasses the router: a router.replace that drops an in-page #hash makes
// Nuxt's scrollBehavior jump to the top of the page.
const setQuery = (patch: Record<string, string | undefined>) => {
  Object.assign(query, patch);
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) { url.searchParams.delete(key); }
    else { url.searchParams.set(key, value); }
  }
  window.history.replaceState(window.history.state, '', url);
};

// The theme goes on <html>, not the wrapper: composite tokens (shadow ladder,
// aliases like --mbl-heat-0) are resolved where they are declared, on :root,
// so a scoped data-theme would show light values inside a "dark" wrapper.
// Page-level head entries override the layout's htmlAttrs, and nothing is
// written to the theme cookie.
useHead({
  htmlAttrs: { 'data-theme': theme },
  title: 'Design system',
  meta: [{ name: 'robots', content: 'noindex' }],
  link: computed(() => {
    const families = FONT_OPTIONS[font.value].families;
    if (!families.length) { return []; }
    return [{
      rel: 'stylesheet',
      href: `https://fonts.googleapis.com/css2?${families.map(f => `family=${f}`).join('&')}&display=swap`,
    }];
  }),
});

type Token = { name: string; raw: string; vsWhite: number; vsSurface: number };

const probe = ref<HTMLElement | null>(null);
const header = ref<HTMLElement | null>(null);
const headerHeight = ref(0);
const allTokens = ref<Array<Token>>([]);
const activeFontFamily = ref('');

// Every custom property declared on a `:root` rule in any same-origin stylesheet.
const collectTokenNames = (): Array<string> => {
  const names = new Set<string>();
  const visit = (rules: CSSRuleList) => {
    for (const rule of Array.from(rules)) {
      if (rule instanceof CSSStyleRule && rule.selectorText === ':root') {
        for (const prop of Array.from(rule.style)) {
          if (prop.startsWith('--')) { names.add(prop); }
        }
      }
      else if ('cssRules' in rule) {
        visit((rule as CSSGroupingRule).cssRules);
      }
    }
  };
  for (const sheet of Array.from(document.styleSheets)) {
    try { visit(sheet.cssRules); }
    catch { /* cross-origin sheet (Google Fonts) */ }
  }
  return [...names];
};

const parseRgb = (value: string): [number, number, number, number] | null => {
  const m = value.match(/rgba?\(([^)]+)\)/);
  if (!m?.[1]) { return null; }
  const parts = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0, parts[3] ?? 1];
};

const luminance = ([r, g, b]: [number, number, number, number]) => {
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};

const blend = (fg: [number, number, number, number], bg: [number, number, number, number]): [number, number, number, number] => {
  const a = fg[3];
  return [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a), 1];
};

const contrast = (a: [number, number, number, number], b: [number, number, number, number]) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
};

const resolveColor = (name: string): [number, number, number, number] | null => {
  if (!probe.value) { return null; }
  probe.value.style.color = '';
  probe.value.style.color = `var(${name})`;
  const resolved = getComputedStyle(probe.value).color;
  // An invalid color falls back to the inherited color; detect that by comparing with a sentinel.
  probe.value.style.color = `var(${name}, rgb(1, 2, 3))`;
  return parseRgb(resolved);
};

const WHITE: [number, number, number, number] = [255, 255, 255, 1];

const readTokens = () => {
  const host = probe.value?.parentElement?.parentElement;
  if (!host || !probe.value) { return; }
  const styles = getComputedStyle(host);
  const surface = resolveColor('--mbl-bg') ?? WHITE;
  allTokens.value = collectTokenNames().sort().map((name) => {
    const raw = styles.getPropertyValue(name).trim();
    const isColor = CSS.supports('color', raw);
    const rgb = isColor ? resolveColor(name) : null;
    return {
      name,
      raw,
      vsWhite: rgb ? contrast(blend(rgb, WHITE), WHITE) : 0,
      vsSurface: rgb ? contrast(blend(rgb, surface), surface) : -1,
    };
  });
  const sample = host.querySelector('.ds-prose');
  activeFontFamily.value = sample ? getComputedStyle(sample).fontFamily : '';
};

const isColorToken = (t: Token) => t.vsSurface !== -1;

const colorGroups = computed(() => {
  const colors = allTokens.value.filter(isColorToken);
  const used = new Set<string>();
  const groups = COLOR_GROUPS.map(({ label, match }) => {
    const tokens = colors.filter(t => !used.has(t.name) && match.test(t.name));
    tokens.forEach(t => used.add(t.name));
    return { label, tokens };
  });
  const rest = colors.filter(t => !used.has(t.name));
  if (rest.length) { groups.push({ label: 'Other', tokens: rest }); }
  return groups.filter(g => g.tokens.length);
});

const byPrefix = (prefix: string) => computed(() => allTokens.value.filter(t => t.name.startsWith(prefix)));
// Every spacing token is declared in rem, so the raw numbers compare directly.
const spaceTokens = computed(() => allTokens.value
  .filter(t => t.name.startsWith('--mbl-space-'))
  .sort((a, b) => parseFloat(a.raw) - parseFloat(b.raw)));
const radiusTokens = byPrefix('--mbl-radius-');
const shadowTokens = computed(() => allTokens.value.filter(t => /^--mbl-(shadow-(?!color)|ring-|focus-ring)/.test(t.name)));

const FILL_PAIRS = [
  { label: 'Primary button', bg: '--primary-color', fg: '--mbl-on-accent' },
  { label: 'Secondary / glow CTA', bg: '--secondary-color', fg: '--mbl-on-accent' },
  { label: 'Link-bright (editor preview)', bg: '--mbl-link-bright', fg: '--mbl-on-accent' },
  { label: 'Danger button', bg: '--mbl-danger', fg: '--mbl-on-accent' },
  { label: 'Success notification', bg: '--mbl-notification-success-bg', fg: '--mbl-notification-success-fg' },
  { label: 'Info notification', bg: '--mbl-notification-info-bg', fg: '--mbl-notification-info-fg' },
  { label: 'Warning notification', bg: '--mbl-notification-warning-bg', fg: '--mbl-notification-warning-fg' },
];
const pairTick = ref(0);
const fillPairs = computed(() => {
  void pairTick.value;
  return FILL_PAIRS.map((pair) => {
    const bg = resolveColor(pair.bg);
    const fg = resolveColor(pair.fg);
    return { ...pair, ratio: bg && fg ? contrast(fg, bg) : 0 };
  });
});

const contrastClass = (ratio: number) => (ratio >= 4.5 ? 'ds-aa' : ratio >= 3 ? 'ds-aa-large' : 'ds-fail');

const refresh = async () => {
  await nextTick();
  readTokens();
  pairTick.value++;
};

onMounted(refresh);

let headerObserver: ResizeObserver | null = null;
onMounted(() => {
  if (!header.value) { return; }
  headerObserver = new ResizeObserver(([entry]) => {
    headerHeight.value = entry!.borderBoxSize[0]!.blockSize;
  });
  headerObserver.observe(header.value);
});
onBeforeUnmount(() => headerObserver?.disconnect());

// unhead updates <html> some time after nextTick, so watching `theme` would read
// the previous theme's values; wait for the attribute itself to change.
let themeObserver: MutationObserver | null = null;
onMounted(() => {
  themeObserver = new MutationObserver(refresh);
  themeObserver.observe(document.documentElement, { attributeFilter: ['data-theme'] });
});
onBeforeUnmount(() => themeObserver?.disconnect());
watch(proposed, refresh);
watch(font, async () => {
  await refresh();
  // Web fonts load asynchronously; re-read the family name once they are in.
  await document.fonts.ready;
  readTokens();
});
</script>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  :global(html:has(.ds)) {
    scroll-behavior: smooth;
  }
}

.ds {
  background-color: var(--mbl-app-canvas-bg);
  color: var(--mbl-text-body);
  min-height: 100vh;

  --ds-font-ui: blinkmacsystemfont, -apple-system, "Segoe UI", roboto, oxygen, ubuntu, cantarell, "Fira Sans", "Droid Sans", "Helvetica Neue", helvetica, arial, sans-serif;
  --ds-font-display: var(--ds-font-ui);
  --ds-font-reading: var(--ds-font-ui);

  font-family: var(--ds-font-ui);
}

/* Font candidates. global.css sets font-family on button/input/select/textarea
   directly, so they need an explicit inherit to follow the wrapper. */
.ds--font-inter {
  --ds-font-ui: "Inter", system-ui, sans-serif;
  --ds-font-display: var(--ds-font-ui);

  font-feature-settings: "cv11", "ss01";
}

.ds--font-source {
  --ds-font-ui: "Source Sans 3", system-ui, sans-serif;
  --ds-font-display: "Source Serif 4", georgia, serif;
  --ds-font-reading: var(--ds-font-display);
}

.ds--font-literata {
  --ds-font-ui: "Nunito Sans", system-ui, sans-serif;
  --ds-font-display: "Literata", georgia, serif;
  --ds-font-reading: var(--ds-font-display);
}

.ds--font-noto {
  --ds-font-ui: "Noto Sans", "Noto Sans KR", system-ui, sans-serif;
  --ds-font-display: "Noto Serif", "Noto Sans KR", georgia, serif;
  --ds-font-reading: var(--ds-font-display);
}

.ds button,
.ds input,
.ds select,
.ds textarea {
  font-family: inherit;
}

.ds .mbl-title,
.ds .mbl-content h2,
.ds .mbl-content h3 {
  font-family: var(--ds-font-display);
}

.ds .ds-scripture {
  font-family: var(--ds-font-reading);
}

/* ── Page chrome ── */
.ds-header {
  position: sticky;
  top: var(--site-nav-height);

  /* Above showcased dropdowns (20) and select arrows (4), below the site nav (35+). */
  z-index: 30;
  background-color: var(--mbl-app-canvas-bg);
  padding-block: var(--mbl-space-sm);
  margin-bottom: var(--mbl-space-2xl);
}

.ds-controls {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: var(--mbl-space-md);
  margin-bottom: var(--mbl-space-md);
}

.ds-controls .mbl-field {
  margin-bottom: 0;
}

.ds-toc {
  display: flex;
  flex-wrap: wrap;
  gap: var(--mbl-space-xs) var(--mbl-space-md);
  font-size: 0.875rem;
}

.ds-section {
  border-top: 1px solid var(--mbl-border);
  padding-top: var(--mbl-space-2xl);
  margin-bottom: var(--mbl-space-3xl);
  scroll-margin-top: calc(var(--site-nav-height) + var(--ds-header-height, 0px));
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

.ds-note--proposed {
  color: var(--mbl-message-info-fg);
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

/* Mirrors LogEntryEditorForm.vue's scoped styles so the drift is visible here. */
.ds-floating {
  gap: var(--mbl-space-md) var(--mbl-space-md);
  display: grid;
  grid-template-columns: 1fr 1fr;
}

.ds-floating__preview {
  background: var(--mbl-link-bright);
  border-radius: var(--mbl-radius-sm);
  color: var(--mbl-on-accent);
  font-weight: bold;
  grid-column: span 2;
  padding: var(--mbl-space-xs);
  text-align: center;
}

.ds-floating__field {
  display: flex;
  flex-direction: column;
  position: relative;
}

.ds-floating__field label {
  background-color: var(--mbl-bg);
  border-radius: var(--mbl-radius-sm);
  color: var(--mbl-link-bright);
  left: 0.75rem;
  padding: 0 var(--mbl-space-2xs);
  pointer-events: none;
  position: absolute;
  top: -0.5rem;
  z-index: 1;
}

.ds-floating__field input,
.ds-floating__field select {
  background-color: var(--mbl-bg);
  border: 1px solid var(--mbl-border-strong);
  border-radius: var(--mbl-radius-sm);
  color: var(--mbl-text);
  font-size: 16px;
  min-height: 3rem;
  padding: var(--mbl-space-xs);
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

/*
 * ── Proposed fixes preview (?proposed=1) ──
 * Page-scoped only; nothing here changes the live system.
 */
.ds--proposed {
  --mbl-radius-control: var(--mbl-radius-xl);
  --mbl-radius-button: var(--mbl-radius-control);
  --mbl-control-height: 2.5rem;
  --mbl-control-height-sm: 2rem;
  --mbl-control-height-lg: 3rem;
  --ds-primary-aa: var(--secondary-color);
  --ds-primary-aa-hover: var(--secondary-color-hover);
}

.ds--proposed .mbl-button,
.ds--proposed .mbl-button--sm,
.ds--proposed .mbl-input,
.ds--proposed .mbl-textarea,
.ds--proposed .mbl-select select,
.ds--proposed .mbl-file__cta,
.ds--proposed .ds-floating__field input,
.ds--proposed .ds-floating__field select {
  border-radius: var(--mbl-radius-control);
}

.ds--proposed .mbl-button--icon {
  border-radius: var(--mbl-radius-circle);
  min-width: var(--mbl-control-height);
}

.ds--proposed .mbl-button,
.ds--proposed .mbl-input:not(.mbl-textarea),
.ds--proposed .mbl-select select,
.ds--proposed .mbl-file__cta,
.ds--proposed .ds-floating__field input,
.ds--proposed .ds-floating__field select {
  min-height: var(--mbl-control-height);
  padding-block: 0;
}

.ds--proposed .mbl-button--sm,
.ds--proposed .mbl-select--sm select {
  min-height: var(--mbl-control-height-sm);
}

.ds--proposed .mbl-button--lg {
  min-height: var(--mbl-control-height-lg);
}

.ds--proposed .mbl-button--icon.mbl-button--sm {
  min-width: var(--mbl-control-height-sm);
}

.ds--proposed .mbl-button--icon.mbl-button--lg {
  min-width: var(--mbl-control-height-lg);
}

.ds--proposed .mbl-select select {
  height: var(--mbl-control-height);
  line-height: normal;
}

.ds--proposed .mbl-select--sm select,
.ds--proposed .mbl-field--addons .mbl-control .mbl-select--sm,
.ds--proposed .mbl-field--addons .mbl-control .mbl-button--sm {
  height: var(--mbl-control-height-sm);
  min-height: var(--mbl-control-height-sm);
}

.ds--proposed .ds-floating__field input,
.ds--proposed .ds-floating__field select {
  border-color: var(--mbl-border);
  font-size: 1rem;
  padding-inline: 0.75em;
}

.ds--proposed .ds-floating__field label {
  color: var(--mbl-text-muted);
  font-size: 0.8rem;
}

.ds--proposed .ds-floating__preview {
  background: var(--mbl-secondary-soft-08);
  border-radius: var(--mbl-radius-control);
  color: var(--mbl-link);
}

.ds--proposed .mbl-button--primary {
  background-color: var(--ds-primary-aa);
}

.ds--proposed .mbl-button--primary:hover {
  background-color: var(--ds-primary-aa-hover);
}

.ds--proposed .mbl-label {
  font-size: 0.875rem;
  font-weight: 600;
}

.ds--proposed .mbl-button:focus,
.ds--proposed .mbl-input:focus,
.ds--proposed .mbl-textarea:focus,
.ds--proposed .mbl-select select:focus {
  outline: none;
}

.ds--proposed .mbl-button:focus-visible,
.ds--proposed .mbl-input:focus-visible,
.ds--proposed .mbl-textarea:focus-visible,
.ds--proposed .mbl-select select:focus-visible {
  border-color: var(--primary-color);
  box-shadow: var(--mbl-focus-ring);
}

.ds--proposed input[type="checkbox"],
.ds--proposed input[type="radio"] {
  accent-color: var(--secondary-color);
}
</style>
