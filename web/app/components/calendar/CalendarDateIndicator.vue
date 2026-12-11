<template>
  <div class="calendar-date-indicator">
    <div class="mbl-title">
      {{ selectedMonth }}
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Dayjs } from 'dayjs';
const props = defineProps<{ selectedDate: Dayjs }>();
const { locale } = useTranslation('calendar');

const selectedMonth = computed(() => {
  const jsDate = props.selectedDate.toDate();
  const month = jsDate.toLocaleString(locale.value, { month: 'long' });
  return `${month} ${jsDate.getFullYear()}`;
});
</script>

<style scoped>
.calendar-date-indicator .mbl-title { margin-bottom: 0; }
</style>
