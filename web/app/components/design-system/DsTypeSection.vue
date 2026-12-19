<template>
  <section id="type" class="ds-section" data-testid="ds-type">
    <h2 class="mbl-title mbl-title--3">
      Typography
    </h2>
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
        <h1>Prose h1</h1>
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
        <h4>Prose h4</h4>
        <ol>
          <li>First</li>
          <li>Second</li>
        </ol>
        <h5>Prose h5</h5>
        <table>
          <thead><tr><th>Plan</th><th>Pace</th></tr></thead>
          <tbody><tr><td>One year</td><td>86 verses a day</td></tr></tbody>
        </table>
        <h6>Prose h6</h6>
        <pre><code>.mbl-content pre</code></pre>
        <hr>
        <p><small>small text</small></p>
      </div>
    </div>

    <h3 class="mbl-title mbl-title--6">
      Font candidates
    </h3>
    <p class="ds-note">
      Compare the pairings here, then pick one to preview it across the whole page, site nav and dialogs included.
      Every non-system family covers Latin and Cyrillic; Korean is listed per pairing.
    </p>
    <div class="ds-grid-2">
      <article
        v-for="(option, key) in FONT_OPTIONS"
        :key="key"
        class="mbl-box ds-font-card"
        :style="{ '--ds-ui': option.ui, '--ds-display': option.display, '--ds-reading': option.reading, fontFeatureSettings: option.features }"
        :data-testid="`ds-font-${key}`"
      >
        <header class="ds-font-card__header">
          <b>{{ option.label }}</b>
          <button type="button" class="mbl-button mbl-button--sm" :disabled="key === font" @click="emit('select-font', key)">
            {{ key === font ? 'Previewing' : 'Preview' }}
          </button>
        </header>
        <p class="ds-note">
          {{ option.note }} Korean: {{ option.korean }}.
        </p>
        <p class="ds-font-card__display">
          Your word is a lamp to my feet
        </p>
        <p>Reading Scripture cover to cover gives you the full arc of the story. 1,189 chapters · 86 verses a day</p>
        <blockquote class="ds-font-card__reading">
          <sup>1</sup> In the beginning was the Word, and the Word was with God, and the Word was God.
        </blockquote>
        <div class="ds-inline-row">
          <input class="mbl-input" :aria-label="`Sample input in ${option.label}`" value="John 1:1">
          <button type="button" class="mbl-button mbl-button--primary">
            Log reading
          </button>
        </div>
        <p lang="uk">
          Споконвіку було Слово, і з Богом було Слово
        </p>
        <p lang="ko">
          태초에 말씀이 계시니라 이 말씀이 하나님과 함께 계셨으니
        </p>
      </article>
    </div>

    <h3 class="mbl-title mbl-title--6">
      Applying {{ FONT_OPTIONS[font].label }}
    </h3>
    <p class="ds-note">
      This is the CSS the preview uses. To ship it, change the base <code>font-family</code> in <code>global.css</code>, add the
      display family to <code>mbl-type.css</code>, and self-host the files: the production CSP is <code>font-src 'self'</code>,
      so Google Fonts only loads in dev.
    </p>
    <pre class="ds-code" data-testid="ds-font-css">{{ buildFontCss(FONT_OPTIONS[font]) }}</pre>
  </section>
</template>

<script setup lang="ts">
import { buildFontCss, FONT_OPTIONS } from '~/helpers/design-system';
import type { FontKey } from '~/helpers/design-system';

defineProps<{ font: FontKey }>();
const emit = defineEmits<{ 'select-font': [font: FontKey] }>();
</script>
