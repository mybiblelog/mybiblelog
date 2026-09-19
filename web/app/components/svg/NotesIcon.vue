<template>
  <svg xmlns="http://www.w3.org/2000/svg" :width.attr="width" :height.attr="height" viewBox="0 0 24 24" fill="none">
    <path
      d="M6 3h9l5 5v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"
      :stroke="fill"
      stroke-width="1.75"
      stroke-linejoin="round"
    />
    <path d="M15 3v5h5" :stroke="fill" stroke-width="1.75" stroke-linejoin="round" />
    <path d="M7.5 12.5h9M7.5 16h6" :stroke="fill" stroke-width="1.75" stroke-linecap="round" />
  </svg>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ width?: string; height?: string; fill?: string }>(), {
  width: '24px', height: '24px', fill: 'currentColor',
});
</script>
