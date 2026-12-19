<!-- TECH-DEBT(proposed-form-controls) -->
<template>
  <section id="form-proposal" class="ds-section" data-testid="ds-form-proposal">
    <h2 class="mbl-title mbl-title--3">
      Form proposal
    </h2>
    <p class="ds-note">
      Not applied yet. Buttons, inputs, selects and file pickers each set their own radius, height and focus style today; this
      gives them one set of tokens. Both columns are live in either theme and with any font, so tab through them to compare focus.
    </p>

    <div ref="comparison" class="ds-grid-2">
      <div class="mbl-box ds-current" data-testid="ds-current">
        <h3 class="mbl-title mbl-title--6">
          Current
        </h3>
        <ds-form-specimen id-prefix="ds-current" />
      </div>
      <div class="mbl-box ds-next" data-testid="ds-next">
        <h3 class="mbl-title mbl-title--6">
          Proposed
        </h3>
        <ds-form-specimen id-prefix="ds-next" />
      </div>
    </div>

    <h3 class="mbl-title mbl-title--6">
      Measured difference
    </h3>
    <p class="ds-note">
      Read from the two columns above. Labels have no box of their own to compare, so only their type changes. Text contrast is
      listed for filled buttons, and AA needs 4.5.
    </p>
    <div class="mbl-box mbl-table-wrap">
      <table class="mbl-table mbl-table--narrow ds-token-table" data-testid="ds-measurements">
        <thead>
          <tr><th>Control</th><th>Height</th><th>Radius</th><th>Font</th><th>Text contrast</th></tr>
        </thead>
        <tbody>
          <tr v-for="row in measurements" :key="row.name">
            <td>{{ row.name }}</td>
            <td v-for="(pair, index) in row.pairs" :key="index">
              <template v-if="pair.current === pair.next">
                {{ pair.current }}
              </template>
              <template v-else>
                {{ pair.current }} → <b>{{ pair.next }}</b>
              </template>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <h3 class="mbl-title mbl-title--6">
      What changes and why
    </h3>
    <div class="mbl-box mbl-table-wrap">
      <table class="mbl-table ds-doc-table">
        <thead>
          <tr><th>Rule</th><th>Today</th><th>Proposed</th><th>Why</th></tr>
        </thead>
        <tbody>
          <tr v-for="change in CHANGES" :key="change.rule">
            <th scope="row">
              {{ change.rule }}
            </th>
            <td>{{ change.today }}</td>
            <td>{{ change.proposed }}</td>
            <td>{{ change.why }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <h3 class="mbl-title mbl-title--6">
      Log-entry editor, rebuilt from shared classes
    </h3>
    <p class="ds-note">
      Replaces the floating-label controls shown under Forms. No scoped control styles needed.
    </p>
    <div class="mbl-box ds-next">
      <div class="ds-editor">
        <div class="mbl-message mbl-message--info ds-editor__wide ds-flush">
          <div class="mbl-message__body">
            John 1:1-18
          </div>
        </div>
        <div v-for="field in EDITOR_FIELDS" :key="field.label">
          <label class="mbl-label" :for="`ds-editor-${field.label}`">{{ field.label }}</label>
          <input v-if="field.type === 'date'" :id="`ds-editor-${field.label}`" class="mbl-input" type="date" :value="field.value">
          <div v-else class="mbl-select mbl-select--block">
            <select :id="`ds-editor-${field.label}`">
              <option>{{ field.value }}</option>
            </select>
          </div>
        </div>
      </div>
    </div>

    <h3 class="mbl-title mbl-title--6">
      Applying it
    </h3>
    <div class="mbl-box mbl-content">
      <ol>
        <li>
          Move <code>assets/css/proposed/form-controls.css</code> into <code>assets/css/mbl/</code> and import it last in
          <code>mbl/index.css</code>. That alone matches this preview.
        </li>
        <li>
          Fold its rules into <code>mbl-button.css</code> and <code>mbl-form.css</code>, its tokens into <code>tokens.css</code>, and
          delete what they replace: the <code>.mbl-field:has(.mbl-button)</code> radius rule, the <code>em</code> heights, the
          <code>:focus</code> styles, and <code>--mbl-radius-button</code> once nothing uses it.
        </li>
        <li>Work through the component list below. Scoped styles override the shared classes, so these don't update by themselves.</li>
        <li>Remove this section, and the <code>proposed-form-controls</code> entry in <code>docs/tech-debt.md</code>.</li>
      </ol>
    </div>

    <h3 class="mbl-title mbl-title--6">
      Components to update by hand
    </h3>
    <div class="mbl-box mbl-table-wrap">
      <table class="mbl-table ds-doc-table">
        <thead>
          <tr><th>Component</th><th>Today</th><th>Change to</th></tr>
        </thead>
        <tbody>
          <tr v-for="item in MIGRATIONS" :key="item.component">
            <th scope="row">
              {{ item.component }}
            </th>
            <td>{{ item.today }}</td>
            <td>{{ item.change }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <h3 class="mbl-title mbl-title--6">
      Still to decide
    </h3>
    <div class="mbl-box mbl-content">
      <ul>
        <li>
          Error text, invalid-field borders and danger notifications still use <code>--mbl-danger</code>, so they no longer match the
          danger button. White on it misses AA, and so does error text on a light surface.
        </li>
        <li>Small inputs and selects stay at 12px text, and iOS Safari zooms the page when a field under 16px gets focus.</li>
        <li>Primary buttons move from the brand cyan to the brand blue, which users will notice most.</li>
      </ul>
    </div>

    <h3 class="mbl-title mbl-title--6">
      Full stylesheet
    </h3>
    <button type="button" class="mbl-button mbl-button--sm" @click="copyCss">
      {{ copied ? 'Copied' : 'Copy CSS' }}
    </button>
    <pre class="ds-code" data-testid="ds-proposed-css">{{ proposedCss }}</pre>
  </section>
</template>

<script setup lang="ts">
import DsFormSpecimen from '~/components/design-system/DsFormSpecimen.vue';
import { contrastRatio, parseRgb } from '~/helpers/design-system';
import proposedCss from '~/assets/css/proposed/form-controls.css?raw';

const props = defineProps<{ refreshKey: number }>();

const CHANGES = [
  {
    rule: 'Radius',
    today: 'Pill buttons, 8px small buttons, 4px fields. Fields turn pill-shaped when a button shares their .mbl-field.',
    proposed: '--mbl-radius-control (12px) everywhere. Icon buttons stay round.',
    why: 'A field and the button beside it should look like a set wherever they appear.',
  },
  {
    rule: 'Height',
    today: 'Set by em padding and line-height, so selects, inputs and buttons land on different heights.',
    proposed: '--mbl-control-height: 2.5rem, with -sm (2rem) and -lg (3rem).',
    why: 'Rows line up without the addon-only height fix.',
  },
  {
    rule: 'Focus',
    today: 'Buttons: 2px cyan outline, also on click. Fields: a 25% opacity ring. Selects, file pickers and .mbl-delete: nothing.',
    proposed: '2px --mbl-link outline on :focus-visible for every control.',
    why: 'Keyboard users can see every control, at 3:1 contrast or better in both themes.',
  },
  {
    rule: 'Primary fill',
    today: '--primary-color, cyan. White text on it fails AA.',
    proposed: '--mbl-control-accent, the brand blue already used by links and marketing buttons.',
    why: 'White text passes AA.',
  },
  {
    rule: 'Danger fill',
    today: '--mbl-danger, #f14668. White text on it fails AA. Hover is a brightness filter.',
    proposed: '--mbl-control-danger, #d81b45, with #b3163a on hover.',
    why: 'White text passes AA in both states, and hover works like the primary button.',
  },
  {
    rule: 'Field surface',
    today: 'Inputs have an inset shadow; selects do not.',
    proposed: 'Neither does.',
    why: 'Adjacent fields match.',
  },
  {
    rule: 'Disabled',
    today: 'Only buttons have a disabled style.',
    proposed: 'Fields use the same 50% opacity, plus a muted fill.',
    why: 'A disabled field looks disabled in every browser.',
  },
  {
    rule: 'Labels',
    today: '16px bold, as heavy as a heading.',
    proposed: '14px semibold.',
    why: 'The value stands out more than its label.',
  },
  {
    rule: 'Checkbox and radio',
    today: 'Browser default accent.',
    proposed: 'accent-color: --mbl-control-accent.',
    why: 'Matches the primary button.',
  },
  {
    rule: 'Full-width select',
    today: 'Not available; selects always shrink to their content.',
    proposed: '.mbl-select--block.',
    why: 'The log-entry editor needs it to drop its own select styles.',
  },
];

const MIGRATIONS = [
  {
    component: 'LogEntryEditorForm',
    today: 'Bare inputs and selects: 2px border, 3rem height, 4px radius, floating labels, its own caret image per theme',
    change: '.mbl-label, .mbl-input and .mbl-select--block, as rebuilt above',
  },
  {
    component: 'PassageSelector, VerseInput',
    today: '.button-group--button, the same square toggle copied into both',
    change: 'TestamentToggle and BookSortToggle, or one shared segmented control',
  },
  {
    component: 'TestamentToggle, BookSortToggle',
    today: 'Pill radius; BookSortToggle hardcodes 2.5rem',
    change: '--mbl-radius-control and --mbl-control-height',
  },
  {
    component: 'DailyVerseCountGoalForm, CanonSelectionForm',
    today: '.option-card: 4px radius. Hover and selected borders use --secondary-color directly',
    change: '--mbl-radius-control and --mbl-control-accent',
  },
  {
    component: 'ThemeSwitcher, LanguageSwitcher',
    today: 'Modal and drawer buttons with their own 6px and 8px radii',
    change: '.mbl-button, or --mbl-radius-control',
  },
  {
    component: 'CalendarMonthPicker, ActionMenu',
    today: 'Their own focus ring and outline colors',
    change: 'The shared 2px --mbl-link outline',
  },
];

const EDITOR_FIELDS = [
  { label: 'Date', value: '2026-12-11', type: 'date' },
  { label: 'Book', value: 'John' },
  { label: 'Start chapter', value: '1' },
  { label: 'Start verse', value: '1' },
  { label: 'End chapter', value: '1' },
  { label: 'End verse', value: '18' },
];

type Measurement = { name: string; pairs: Array<{ current: string; next: string }> };

const comparison = ref<HTMLElement | null>(null);
const measurements = ref<Measurement[]>([]);

const textContrast = ({ color, backgroundColor }: CSSStyleDeclaration) =>
  `${contrastRatio(parseRgb(color)!, parseRgb(backgroundColor)!)}:1`;

const measure = (element: HTMLElement) => {
  const style = getComputedStyle(element);
  const isLabel = element.matches('.mbl-label');
  const corners = [style.borderTopLeftRadius, style.borderTopRightRadius];
  const radius = corners[0] === corners[1] ? corners[0]! : corners.join(' / ');
  return [
    isLabel ? '–' : `${Math.round(element.getBoundingClientRect().height * 10) / 10}px`,
    isLabel ? '–' : radius.replaceAll('999px', 'pill').replaceAll('50%', 'round'),
    `${style.fontSize} / ${style.fontWeight}`,
    element.matches('.mbl-button--primary, .mbl-button--danger') ? textContrast(style) : '–',
  ];
};

const readMeasurements = () => {
  const [current, next] = ['.ds-current', '.ds-next'].map(selector =>
    Array.from(comparison.value?.querySelectorAll<HTMLElement>(`:scope > ${selector} [data-measure]`) ?? []));
  measurements.value = current!.map((element, index) => {
    const after = measure(next![index]!);
    return {
      name: element.dataset.measure!,
      pairs: measure(element).map((value, column) => ({ current: value, next: after[column]! })),
    };
  });
};

onMounted(readMeasurements);
watch(() => props.refreshKey, readMeasurements, { flush: 'post' });

const copied = ref(false);
const copyCss = async () => {
  await navigator.clipboard.writeText(proposedCss);
  copied.value = true;
  setTimeout(() => { copied.value = false; }, 2000);
};
</script>
