<template>
  <div>
    <h2 class="mbl-title mbl-title--4">
      {{ t('chapters') }}
    </h2>
    <p class="insights-intro">
      {{ t('description') }}
    </p>
    <p v-if="loading" class="insights-loading">
      {{ t('loading') }}
    </p>
    <chapter-count-chart v-else :entries="entries" />
  </div>
</template>

<script setup lang="ts">
import ChapterCountChart from '~/components/insights/ChapterCountChart.vue';
import { useLogEntriesStore } from '~/stores/log-entries';

const { t } = useI18n();
const store = useLogEntriesStore();
const entries = computed(() => store.logEntries);
const loading = ref(false);

onMounted(async () => {
  if (store.logEntries.length === 0) {
    loading.value = true;
    try {
      await store.loadLogEntries();
    }
    finally {
      loading.value = false;
    }
  }
});
</script>

<style scoped>
.insights-intro {
  margin-bottom: var(--mbl-space-xl);
  color: var(--mbl-text-body);
}

.insights-loading {
  color: var(--mbl-text-muted);
}
</style>

<i18n lang="json">
{
  "en": {
    "chapters": "Chapters",
    "description": "How many whole chapters you have read each day and each week.",
    "loading": "Loading your reading history…"
  },
  "de": {
    "chapters": "Kapitel",
    "description": "Wie viele Kapitel Sie jeden Tag und jede Woche vollständig gelesen haben.",
    "loading": "Ihr Leseverlauf wird geladen…"
  },
  "es": {
    "chapters": "Capítulos",
    "description": "Cuántos capítulos completos ha leído cada día y cada semana.",
    "loading": "Cargando tu historial de lectura…"
  },
  "fr": {
    "chapters": "Chapitres",
    "description": "Le nombre de chapitres lus en entier chaque jour et chaque semaine.",
    "loading": "Chargement de votre historique de lecture…"
  },
  "ko": {
    "chapters": "장",
    "description": "날마다, 주마다 끝까지 읽은 장의 수입니다.",
    "loading": "읽기 기록을 불러오는 중…"
  },
  "pt": {
    "chapters": "Capítulos",
    "description": "Quantos capítulos completos você leu em cada dia e em cada semana.",
    "loading": "Carregando seu histórico de leitura…"
  },
  "uk": {
    "chapters": "Розділи",
    "description": "Скільки розділів ви повністю прочитали щодня і щотижня.",
    "loading": "Завантаження історії читання…"
  }
}
</i18n>
