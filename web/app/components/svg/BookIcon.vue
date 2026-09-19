<template>
  <svg xmlns="http://www.w3.org/2000/svg" :width.attr="width" :height.attr="height" viewBox="0 0 24 24" fill="none">
    <path
      d="M12 6.5c-1.6-1.2-3.7-1.8-6.5-1.8-.6 0-1 .45-1 1v12c0 .55.45 1 1 1 2.8 0 4.9.6 6.5 1.8 1.6-1.2 3.7-1.8 6.5-1.8.55 0 1-.45 1-1v-12c0-.55-.45-1-1-1-2.8 0-4.9.6-6.5 1.8z"
      :stroke="fill"
      stroke-width="1.75"
      stroke-linejoin="round"
    />
    <path d="M12 6.5v13" :stroke="fill" stroke-width="1.75" />
  </svg>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ width?: string; height?: string; fill?: string }>(), {
  width: '24px', height: '24px', fill: 'currentColor',
});
</script>
