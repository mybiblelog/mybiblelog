<template>
  <svg xmlns="http://www.w3.org/2000/svg" :width.attr="width" :height.attr="height" viewBox="0 0 24 24" fill="none">
    <circle cx="5" cy="12" r="2" :fill="fill" />
    <circle cx="12" cy="12" r="2" :fill="fill" />
    <circle cx="19" cy="12" r="2" :fill="fill" />
  </svg>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ width?: string; height?: string; fill?: string }>(), {
  width: '24px', height: '24px', fill: 'currentColor',
});
</script>
