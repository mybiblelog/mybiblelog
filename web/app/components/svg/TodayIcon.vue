<template>
  <svg xmlns="http://www.w3.org/2000/svg" :width.attr="width" :height.attr="height" viewBox="0 0 24 24" fill="none">
    <rect
      x="3"
      y="4"
      width="18"
      height="17"
      rx="2"
      :stroke="fill"
      stroke-width="1.75"
    />
    <path d="M3 9h18" :stroke="fill" stroke-width="1.75" />
    <path d="M8 2v4M16 2v4" :stroke="fill" stroke-width="1.75" stroke-linecap="round" />
    <circle cx="12" cy="14.5" r="2.25" :fill="fill" />
  </svg>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ width?: string; height?: string; fill?: string }>(), {
  width: '24px', height: '24px', fill: 'currentColor',
});
</script>
