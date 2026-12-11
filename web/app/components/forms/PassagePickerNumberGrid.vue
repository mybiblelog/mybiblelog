<template>
  <div
    ref="rootRef"
    class="number-grid"
    :class="{ 'number-grid--strip': strip }"
    @pointerover="onPointerOver"
  >
    <button
      v-for="n in count"
      :key="n"
      type="button"
      class="number-grid__cell"
      :class="cellClass(n)"
      :data-n="n"
      :data-testid="testIdPrefix ? `${testIdPrefix}-${n}` : undefined"
      :aria-pressed="isPressed(n)"
      @pointerdown="onPointerDown($event, n)"
      @click="onClick(n)"
    >
      {{ n }}
    </button>
  </div>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{
  count: number;
  /** CSS classes for a cell: any of is-in-range, is-start, is-end, is-pending, is-dashed. */
  cellClass?: (n: number) => string | string[];
  testIdPrefix?: string;
  /** Lay the cells out in one horizontally scrolling row. */
  strip?: boolean;
  /** Allow selecting a range by dragging across cells with a mouse. */
  draggable?: boolean;
}>(), {
  cellClass: () => '',
  testIdPrefix: '',
  strip: false,
  draggable: false,
});

const emit = defineEmits<{
  tap: [n: number];
  /** Fired repeatedly while a mouse drag is in progress, with the ordered range. */
  drag: [from: number, to: number];
}>();

const rootRef = ref<HTMLElement | null>(null);

const isPressed = (n: number) => {
  const classes = props.cellClass(n);
  const list = Array.isArray(classes) ? classes : classes.split(' ');
  return list.includes('is-start') || list.includes('is-end');
};

// Mouse drag-to-select. Touch keeps plain taps, since dragging a finger across
// the grid should scroll it rather than select.
let dragStart: number | null = null;
let dragMoved = false;
let suppressClick = false;

function onPointerDown(event: PointerEvent, n: number) {
  if (!props.draggable || event.pointerType !== 'mouse' || event.button !== 0) { return; }
  dragStart = n;
  dragMoved = false;
  window.addEventListener('pointerup', onPointerUp, { once: true });
}

function onPointerOver(event: PointerEvent) {
  if (dragStart === null) { return; }
  const cell = (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-n]');
  if (!cell) { return; }
  const n = Number(cell.dataset.n);
  if (n === dragStart && !dragMoved) { return; }
  dragMoved = true;
  emit('drag', Math.min(dragStart, n), Math.max(dragStart, n));
}

function onPointerUp() {
  // The click that follows a drag would otherwise collapse the range again.
  if (dragMoved) {
    suppressClick = true;
    setTimeout(() => { suppressClick = false; }, 0);
  }
  dragStart = null;
  dragMoved = false;
}

function onClick(n: number) {
  if (suppressClick) { return; }
  emit('tap', n);
}

/** Scrolls a cell into view inside the grid (strip) or its scroll container. */
function revealCell(n: number) {
  const cell = rootRef.value?.querySelector<HTMLElement>(`[data-n="${n}"]`);
  if (!cell || !rootRef.value) { return; }
  if (props.strip) {
    const strip = rootRef.value;
    strip.scrollLeft = cell.offsetLeft - strip.clientWidth / 2 + cell.clientWidth / 2;
  }
  else {
    cell.scrollIntoView?.({ block: 'center' });
  }
}

defineExpose({ revealCell });

onBeforeUnmount(() => {
  window.removeEventListener('pointerup', onPointerUp);
});
</script>

<style scoped>
.number-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(2.75rem, 1fr));
  gap: var(--mbl-space-2xs);
  user-select: none;
}

.number-grid--strip {
  display: flex;
  overflow-x: auto;
  scrollbar-width: none;
  padding-bottom: var(--mbl-space-xs);
}

.number-grid--strip::-webkit-scrollbar {
  display: none;
}

.number-grid__cell {
  flex: none;
  min-width: 2.75rem;
  height: 2.75rem;
  padding: 0;
  border: 1px solid var(--mbl-border);
  border-radius: var(--mbl-radius-lg);
  background: var(--mbl-bg);
  color: var(--mbl-text-strong);
  font: inherit;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  -webkit-touch-callout: none;
  transition: background-color 0.15s ease-out, border-color 0.15s ease-out;
}

.number-grid--strip .number-grid__cell {
  height: 2.5rem;
}

.number-grid__cell:hover {
  border-color: var(--mbl-range-border);
}

.number-grid__cell:focus-visible {
  outline: none;
  box-shadow: var(--mbl-focus-ring);
}

.number-grid__cell.is-in-range {
  background: var(--mbl-range-bg);
  border-color: var(--mbl-range-border);
}

.number-grid__cell.is-start,
.number-grid__cell.is-end {
  background: var(--mbl-range-end-bg);
  border-color: var(--mbl-range-end-bg);
  color: var(--mbl-range-end-fg);
  font-weight: 700;
}

.number-grid__cell.is-dashed:not(.is-start, .is-in-range) {
  border-style: dashed;
}

.number-grid__cell.is-pending {
  animation: number-grid-pulse 1.1s ease-in-out infinite;
}

@keyframes number-grid-pulse {
  50% { outline: 4px solid var(--mbl-range-border); }
}

@media (prefers-reduced-motion: reduce) {
  .number-grid__cell.is-pending {
    animation: none;
    outline: 3px solid var(--mbl-range-border);
  }
}
</style>
