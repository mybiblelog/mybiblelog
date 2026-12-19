<template>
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
      <div v-for="align in ['start', 'center', 'end']" :key="align" :class="['mbl-button-group', `mbl-button-group--${align}`]">
        <code class="ds-type-row__label">group--{{ align }}</code>
        <button type="button" class="mbl-button">
          One
        </button>
        <button type="button" class="mbl-button">
          Two
        </button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
const BUTTON_VARIANTS = ['', 'mbl-button--primary', 'mbl-button--light', 'mbl-button--danger', 'mbl-button--text'];
</script>
