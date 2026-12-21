<template>
  <section id="forms" class="ds-section" data-testid="ds-forms">
    <h2 class="mbl-title mbl-title--3">
      Forms
    </h2>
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
          <label class="mbl-label" for="ds-note-field">Note</label>
          <div class="mbl-control">
            <textarea id="ds-note-field" class="mbl-textarea" placeholder="What stood out to you?" />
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
              <span class="mbl-file__text">Choose a file…</span>
            </label>
          </div>
        </div>
        <div class="mbl-field mbl-file-block">
          <input class="mbl-input mbl-input--short" type="time" value="07:00" aria-label="Reminder time">
        </div>
        <div class="mbl-field">
          <input class="mbl-input" type="color" value="#0965f7" aria-label="Tag color">
        </div>
        <div class="mbl-field">
          <input class="mbl-input" value="Disabled input" disabled aria-label="Disabled input">
        </div>
        <div class="mbl-field mbl-field--flush">
          <div class="mbl-select">
            <select disabled aria-label="Disabled select">
              <option>Disabled select</option>
            </select>
          </div>
        </div>
        <div class="mbl-button-group ds-form-actions">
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
              <input class="mbl-input" placeholder="Search notes" aria-label="Search notes">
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
            <input class="mbl-input" type="number" value="86" aria-label="Daily goal">
            <button type="button" class="mbl-button mbl-button--primary">
              Update goal
            </button>
          </div>
          <div class="ds-inline-row">
            <div class="mbl-select">
              <select aria-label="Page size"><option>20 per page</option></select>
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
                <select aria-label="Sort"><option>Newest</option></select>
              </div>
            </div>
          </div>
        </div>

        <div class="mbl-box" data-testid="ds-forms-wild">
          <h3 class="mbl-title mbl-title--6">
            In the wild: controls that bypass <code>.mbl-input</code>
          </h3>
          <p class="ds-note">
            <code>LogEntryEditorForm</code>, the real component. Its scoped styles ignore the proposed preview; the form proposal
            shows the replacement.
          </p>
          <log-entry-editor-form />
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { Bible } from '@mybiblelog/shared';
import LogEntryEditorForm from '~/components/forms/LogEntryEditorForm.vue';
import { useLogEntryEditorStore } from '~/stores/log-entry-editor';

const JOHN = 43;
const logEntryEditorStore = useLogEntryEditorStore();

onMounted(() => {
  if (logEntryEditorStore.open) { return; }
  logEntryEditorStore.setPassage({
    startVerseId: Bible.makeVerseId(JOHN, 3, 1),
    endVerseId: Bible.makeVerseId(JOHN, 3, 36),
  });
  logEntryEditorStore.updateDate('2026-12-11');
});
onBeforeUnmount(() => logEntryEditorStore.$reset());
</script>
