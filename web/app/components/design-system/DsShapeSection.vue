<template>
  <section id="shape" class="ds-section" data-testid="ds-shape">
    <h2 class="mbl-title mbl-title--3">
      Radius
    </h2>
    <div class="ds-tiles">
      <div v-for="token in radiusTokens" :key="token.name" class="ds-tile">
        <div class="ds-tile__shape" :style="{ borderRadius: `var(${token.name})` }" />
        <code>{{ token.name.replace('--mbl-radius-', '') }}</code>
        <span class="ds-swatch__value">{{ token.light }}</span>
      </div>
    </div>

    <h2 class="mbl-title mbl-title--3">
      Elevation, rings and insets
    </h2>
    <div class="ds-tiles">
      <div v-for="token in shadowTokens" :key="token.name" class="ds-tile">
        <div class="ds-tile__shape ds-tile__shape--surface" :style="{ boxShadow: `var(${token.name})` }" />
        <code>{{ token.name.replace('--mbl-', '') }}</code>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { Token } from '~/helpers/design-system';

const props = defineProps<{ tokens: Token[] }>();

const radiusTokens = computed(() => props.tokens.filter(({ name }) => name.startsWith('--mbl-radius-')));
const shadowTokens = computed(() => props.tokens.filter(({ name }) => /^--mbl-(shadow-(?!color)|ring-|focus-ring)/.test(name)));
</script>
