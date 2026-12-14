<template>
  <div class="my-plans" data-testid="my-plans">
    <p v-if="!sections.current.length && !sections.finished.length" class="my-plans__none">
      {{ t('none') }}
    </p>
    <div v-if="sections.current.length" class="my-plans__list" role="list" data-testid="my-plans-current">
      <plan-row v-for="entry in sections.current" :key="entry.enrollment.id" :entry="entry" role="listitem" />
    </div>
    <details v-if="sections.finished.length" class="my-plans__finished" data-testid="my-plans-finished">
      <summary>{{ t('finished', { count: sections.finished.length }) }}</summary>
      <div class="my-plans__list" role="list">
        <plan-row v-for="entry in sections.finished" :key="entry.enrollment.id" :entry="entry" role="listitem" />
      </div>
    </details>
  </div>
</template>

<script setup lang="ts">
import PlanRow from '~/components/plans/PlanRow.vue';
import { useReadingPlansStore } from '~/stores/reading-plans';

const { t } = useI18n();
const sections = computed(() => useReadingPlansStore().sections);
</script>

<style scoped>
.my-plans__list {
  display: flex;
  flex-direction: column;
  gap: var(--mbl-space-sm);
}

.my-plans__none {
  margin: 0 0 var(--mbl-space-sm);
  color: var(--mbl-text-muted);
}

.my-plans__finished {
  margin-top: var(--mbl-space-md);
}

.my-plans__finished summary {
  margin-bottom: var(--mbl-space-sm);
  color: var(--mbl-text-muted);
  cursor: pointer;
}
</style>

<i18n lang="json">
{
  "en": { "none": "You haven't started a reading plan yet.", "finished": "Finished plans ({count})" },
  "de": { "none": "Sie haben noch keinen Leseplan begonnen.", "finished": "Abgeschlossene Pläne ({count})" },
  "es": { "none": "Aún no has empezado un plan de lectura.", "finished": "Planes terminados ({count})" },
  "fr": { "none": "Vous n'avez pas encore commencé de plan de lecture.", "finished": "Plans terminés ({count})" },
  "ko": { "none": "아직 시작한 읽기 계획이 없습니다.", "finished": "완료한 계획 ({count})" },
  "pt": { "none": "Você ainda não começou um plano de leitura.", "finished": "Planos concluídos ({count})" },
  "uk": { "none": "Ви ще не почали жодного плану читання.", "finished": "Завершені плани ({count})" }
}
</i18n>
