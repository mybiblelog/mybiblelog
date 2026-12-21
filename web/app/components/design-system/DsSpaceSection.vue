<template>
  <section id="space" class="ds-section" data-testid="ds-space">
    <h2 class="mbl-title mbl-title--3">
      Spacing
    </h2>
    <div class="mbl-box ds-stack-sm">
      <div v-for="token in spaceTokens" :key="token.name" class="ds-bar-row">
        <code>{{ token.name.replace('--mbl-', '') }}</code>
        <span class="ds-bar" :style="{ width: `var(${token.name})` }" />
        <span class="ds-swatch__value">{{ token.light }}</span>
      </div>
    </div>

    <h3 class="mbl-title mbl-title--6">
      Layout, motion and stacking
    </h3>
    <div class="ds-grid-2">
      <div v-for="group in groups" :key="group.label" class="mbl-box">
        <table class="mbl-table mbl-table--narrow ds-token-table">
          <caption>{{ group.label }}</caption>
          <tbody>
            <tr v-for="token in group.tokens" :key="token.name">
              <td><code>{{ token.name }}</code></td>
              <td class="ds-token-table__value">
                {{ token.light }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { Token } from '~/helpers/design-system';

const props = defineProps<{ tokens: Token[] }>();

const matching = (pattern: RegExp) => props.tokens.filter(({ name }) => pattern.test(name));

// Every spacing token is declared in rem, so the raw numbers compare directly.
const spaceTokens = computed(() => matching(/^--mbl-space-/)
  .sort((a, b) => parseFloat(a.resolved) - parseFloat(b.resolved)));

const groups = computed(() => [
  { label: 'Page layout', tokens: matching(/^--(mbl-(page|box|content|tab-bar|bottom)-|modal-margin|header-height|site-nav-height)/) },
  { label: 'Motion', tokens: matching(/^--(transition-|modal-scale)/) },
  {
    label: 'Stacking, topmost first',
    tokens: matching(/^--z-index-/).sort((a, b) => Number(b.resolved) - Number(a.resolved)),
  },
]);
</script>
