<template>
  <div class="ds-stack">
    <div class="ds-inline-row">
      <input class="mbl-input" type="number" value="86" aria-label="Daily goal" data-measure="Input">
      <button type="button" class="mbl-button mbl-button--primary" data-measure="Button">
        Update goal
      </button>
    </div>
    <div class="ds-inline-row">
      <div class="mbl-select">
        <select aria-label="Page size" data-measure="Select">
          <option>20 per page</option>
        </select>
      </div>
      <button type="button" class="mbl-button">
        Reset
      </button>
      <button type="button" class="mbl-button mbl-button--danger" data-measure="Button, danger">
        Delete
      </button>
      <button type="button" class="mbl-button mbl-button--icon" aria-label="Add" data-measure="Icon button">
        +
      </button>
    </div>
    <div class="ds-inline-row">
      <div class="mbl-select mbl-select--sm">
        <select aria-label="Sort" data-measure="Select, small">
          <option>Newest</option>
        </select>
      </div>
      <button type="button" class="mbl-button mbl-button--sm" data-measure="Button, small">
        Small
      </button>
      <button type="button" class="mbl-button mbl-button--lg" data-measure="Button, large">
        Large
      </button>
    </div>
    <div class="mbl-field mbl-field--addons">
      <div class="mbl-control mbl-control--expanded">
        <input class="mbl-input" placeholder="Search notes" aria-label="Search notes" data-measure="Input, joined">
      </div>
      <div class="mbl-control">
        <button type="button" class="mbl-button mbl-button--primary" data-measure="Button, joined">
          Search
        </button>
      </div>
    </div>
    <div class="mbl-field">
      <label class="mbl-label" :for="`${idPrefix}-email`" data-measure="Label">Email</label>
      <input :id="`${idPrefix}-email`" class="mbl-input mbl-input--danger" type="email" value="not-an-email">
      <span class="mbl-help mbl-help--danger">Enter a valid email address.</span>
    </div>
    <textarea class="mbl-textarea" rows="2" aria-label="Note" placeholder="What stood out to you?" data-measure="Textarea" />
    <div class="ds-inline-row">
      <input class="mbl-input" value="Disabled" disabled aria-label="Disabled input">
      <button type="button" class="mbl-button" disabled>
        Disabled
      </button>
    </div>
    <div class="ds-inline-row">
      <div class="mbl-file">
        <label class="mbl-file__cta" data-measure="File picker">
          <input class="mbl-file__input" type="file">
          <span class="mbl-file__text">Choose a file…</span>
        </label>
      </div>
      <label class="mbl-checkbox"><input type="checkbox" checked> Reminder</label>
      <label class="mbl-radio"><input type="radio" checked> Newest</label>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{ idPrefix: string }>();
</script>
