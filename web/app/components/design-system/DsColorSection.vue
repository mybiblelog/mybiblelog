<template>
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
            <span class="ds-swatch__value">{{ token.resolved }}</span>
            <span class="ds-swatch__contrast">
              <span :class="contrastGrade(token.contrast!.white).className">W {{ token.contrast!.white }}</span>
              <span :class="contrastGrade(token.contrast!.surface).className">S {{ token.contrast!.surface }}</span>
            </span>
          </div>
        </div>
      </div>
    </div>

    <h3 class="mbl-title mbl-title--6">
      Gradients
    </h3>
    <div class="ds-swatches">
      <div v-for="token in gradients" :key="token.name" class="ds-swatch">
        <div class="ds-swatch__chip" :style="{ background: `var(${token.name})` }" />
        <div class="ds-swatch__meta">
          <code class="ds-swatch__name">{{ token.name.replace('--mbl-', '') }}</code>
        </div>
      </div>
    </div>

    <h3 class="mbl-title mbl-title--6">
      Text on brand &amp; status fills
    </h3>
    <div class="ds-pairs">
      <div v-for="pair in fillPairs" :key="pair.bg" class="ds-pair" :style="{ background: `var(${pair.bg})`, color: `var(${pair.fg})` }">
        <b>Aa</b> {{ pair.label }}
        <span class="ds-pair__ratio">{{ pair.ratio }}:1 {{ contrastGrade(pair.ratio).label }}</span>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { contrastGrade } from '~/helpers/design-system';
import type { Token } from '~/helpers/design-system';

const props = defineProps<{
  tokens: Token[];
  fillPairs: Array<{ label: string; bg: string; fg: string; ratio: number }>;
}>();

const COLOR_GROUPS: Array<{ label: string; match: RegExp }> = [
  { label: 'Brand primitives', match: /^--(primary|secondary|tertiary)-color/ },
  { label: 'Neutral ramp', match: /^--neutral-/ },
  { label: 'Text', match: /^--mbl-(text|on-accent|code|tab-active)/ },
  { label: 'Surfaces', match: /^--mbl-(app-canvas|bg|surface|scrim|busy|progress|tag-option|calendar)/ },
  { label: 'Borders', match: /^--mbl-(border|menu-border)/ },
  { label: 'Links & blues', match: /^--mbl-(link|info$)/ },
  { label: 'Status', match: /^--mbl-(danger|success|warning|award|star|scripture)/ },
  { label: 'Message & notification', match: /^--mbl-(message|notification)-/ },
  { label: 'Translucent overlays & tints', match: /^--mbl-(overlay|primary-|secondary-|tertiary-)/ },
  { label: 'Shadow colors', match: /^--mbl-shadow-color-/ },
  { label: 'Data viz', match: /^--mbl-(heat|recency|chart)-/ },
  { label: 'Other', match: /./ },
];

const colorGroups = computed(() => {
  const groups = COLOR_GROUPS.map(({ label }) => ({ label, tokens: [] as Token[] }));
  for (const token of props.tokens.filter(({ contrast }) => contrast)) {
    groups[COLOR_GROUPS.findIndex(({ match }) => match.test(token.name))]!.tokens.push(token);
  }
  return groups.filter(group => group.tokens.length);
});

const gradients = computed(() => props.tokens.filter(({ resolved }) => resolved.includes('gradient(')));
</script>
