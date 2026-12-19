<template>
  <section id="tokens" class="ds-section" data-testid="ds-tokens">
    <h2 class="mbl-title mbl-title--3">
      All custom properties <span class="ds-count">{{ tokens.length }}</span>
    </h2>
    <p class="ds-note">
      Values as declared. An empty Dark cell means the dark theme inherits the light value.
    </p>
    <div class="mbl-box">
      <div class="mbl-table-wrap">
        <table class="mbl-table mbl-table--narrow ds-token-table">
          <thead><tr><th>Token</th><th>Light</th><th>Dark</th></tr></thead>
          <tbody>
            <tr v-for="token in tokens" :key="token.name">
              <td><code>{{ token.name }}</code></td>
              <td class="ds-token-table__value">
                {{ token.light ?? 'not set' }}
              </td>
              <td class="ds-token-table__value">
                {{ token.dark ?? '' }}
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

defineProps<{ tokens: Token[] }>();
</script>
