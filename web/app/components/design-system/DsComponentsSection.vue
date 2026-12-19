<template>
  <section id="components" class="ds-section" data-testid="ds-components">
    <h2 class="mbl-title mbl-title--3">
      Components
    </h2>
    <p class="ds-note">
      Real shared Vue components with sample props. Feature components tied to signed-in data are not shown.
    </p>
    <div class="ds-grid-2">
      <div class="mbl-box ds-stack">
        <h3 class="mbl-title mbl-title--6 ds-flush">
          Progress and loading
        </h3>
        <completion-bar :percentage="62" />
        <double-progress-bar :primary-percentage="35" :secondary-percentage="60" />
        <pill-progress-bar :current-step="2" :total-steps="4" />
        <segment-bar :segments="SEGMENTS" thick />
        <div class="ds-viewport ds-viewport--busy-bar">
          <busy-bar busy />
        </div>
        <skeleton-loader v-for="variant in SKELETONS" :key="variant" :variant="variant" />
      </div>

      <div class="mbl-box ds-stack">
        <h3 class="mbl-title mbl-title--6 ds-flush">
          Selection
        </h3>
        <testament-toggle v-model="testament" />
        <div class="mbl-button-group">
          <book-sort-toggle v-model="sortOrder" />
          <action-menu :actions="[{ label: 'Edit' }, { label: 'Delete' }]" />
          <passage-note-tag-pill v-for="tag in TAGS" :key="tag.id" :tag="tag" />
        </div>
        <verse-input v-model="passage" placeholder="John 1:1-18" />
        <passage-note-tag-selector :passage-note-tags="TAGS" :selected-tag-ids="selectedTagIds" @change="selectedTagIds = $event" />
        <grid-selector :options="BOOKS" :columns="2" />
        <tap-range-selector :min="1" :max="12" :columns="6" />
      </div>

      <div class="mbl-box ds-stack">
        <h3 class="mbl-title mbl-title--6 ds-flush">
          Overlays
        </h3>
        <div class="mbl-button-group">
          <button type="button" class="mbl-button" data-testid="ds-open-modal" @click="modalOpen = true">
            Modal
          </button>
          <button type="button" class="mbl-button" @click="dialogStore.alert({ title: 'Alert', message: 'A one-button dialog.' })">
            Alert
          </button>
          <button type="button" class="mbl-button" @click="confirmDelete">
            Confirm
          </button>
          <button type="button" class="mbl-button" @click="actionSheetStore.openSheet({ title: 'John 1', actions: [{ label: 'Edit' }, { label: 'Delete' }] })">
            Action sheet
          </button>
          <button v-for="type in TOASTS" :key="type" type="button" class="mbl-button" @click="toastStore.add({ type, text: `Sample ${type} toast` })">
            Toast: {{ type }}
          </button>
        </div>
      </div>

      <div class="mbl-box ds-stack">
        <h3 class="mbl-title mbl-title--6 ds-flush">
          Icons
        </h3>
        <div class="ds-icons">
          <span v-for="(icon, name) in ICONS" :key="name" class="ds-icon">
            <component :is="icon" width="24px" height="24px" />
            <code>{{ name }}</code>
          </span>
        </div>
      </div>
    </div>

    <app-modal :open="modalOpen" title="Sample modal" @close="modalOpen = false">
      <template #content>
        <div class="mbl-field">
          <label class="mbl-label" for="ds-modal-input">Tag name</label>
          <input id="ds-modal-input" class="mbl-input" value="Promises">
        </div>
      </template>
      <template #footer>
        <button type="button" class="mbl-button mbl-button--primary" @click="modalOpen = false">
          Save
        </button>
      </template>
    </app-modal>
  </section>
</template>

<script setup lang="ts">
import { Bible } from '@mybiblelog/shared';
import type { BookSortOrder, TestamentFilter } from '@mybiblelog/shared';
import type { Component } from 'vue';
import BookSortToggle from '~/components/bible/BookSortToggle.vue';
import SegmentBar from '~/components/bible/SegmentBar.vue';
import TestamentToggle from '~/components/bible/TestamentToggle.vue';
import GridSelector from '~/components/forms/GridSelector.vue';
import PassageNoteTagSelector from '~/components/forms/PassageNoteTagSelector.vue';
import TapRangeSelector from '~/components/forms/TapRangeSelector.vue';
import VerseInput from '~/components/forms/VerseInput.vue';
import PassageNoteTagPill from '~/components/notes/PassageNoteTagPill.vue';
import AppModal from '~/components/popups/AppModal.vue';
import ActionMenu from '~/components/ui/ActionMenu.vue';
import BusyBar from '~/components/ui/BusyBar.vue';
import CompletionBar from '~/components/ui/CompletionBar.vue';
import DoubleProgressBar from '~/components/ui/DoubleProgressBar.vue';
import PillProgressBar from '~/components/ui/PillProgressBar.vue';
import SkeletonLoader from '~/components/ui/SkeletonLoader.vue';
import { useActionSheetStore } from '~/stores/action-sheet';
import { useDialogStore } from '~/stores/dialog';
import { useToastStore } from '~/stores/toast';

const SKELETONS = ['log-entry', 'note', 'tag'] as const;
const TOASTS = ['info', 'success', 'warning', 'error'];
const TAGS = [
  { id: 'promises', label: 'Promises', color: '#0965f7' },
  { id: 'prayer', label: 'Prayer', color: '#2f8f4e' },
];
const BOOKS = ['Genesis', 'Exodus', 'Leviticus', 'Numbers'].map((label, index) => ({ label, value: index + 1 }));
const SEGMENTS = [
  { startVerseId: Bible.makeVerseId(43, 1, 1), endVerseId: Bible.makeVerseId(43, 1, 18), verseCount: 18, read: true, percentage: 35 },
  { startVerseId: Bible.makeVerseId(43, 1, 19), endVerseId: Bible.makeVerseId(43, 1, 51), verseCount: 33, read: false, percentage: 65 },
];

const ICONS = Object.fromEntries(
  Object.entries(import.meta.glob<Component>('../svg/*.vue', { eager: true, import: 'default' }))
    .map(([path, icon]) => [path.replace(/^.*\/|Icon\.vue$/g, ''), icon]),
);

const testament = ref<TestamentFilter>('all');
const sortOrder = ref<BookSortOrder>('numerical');
const passage = ref<{ startVerseId: number; endVerseId: number } | null>(null);
const selectedTagIds = ref(['promises']);
const modalOpen = ref(false);

const dialogStore = useDialogStore();
const actionSheetStore = useActionSheetStore();
const toastStore = useToastStore();

const confirmDelete = () => dialogStore.confirm({
  title: 'Delete entry?',
  message: 'A two-button dialog.',
  confirmButtonText: 'Delete',
  confirmButtonType: 'danger',
});
</script>
