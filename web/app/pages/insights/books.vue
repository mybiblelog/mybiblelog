<template>
  <div>
    <h2 class="mbl-title mbl-title--4">
      {{ tc('insights.books') }}
    </h2>
    <p class="insights-intro">
      {{ t('description') }}
    </p>
    <p v-if="loading" class="insights-loading">
      {{ tc('insights.loading_history') }}
    </p>
    <book-recency-list v-else :entries="entries" />
  </div>
</template>

<script setup lang="ts">
import BookRecencyList from '~/components/insights/BookRecencyList.vue';
import { useLogEntriesStore } from '~/stores/log-entries';

const { t } = useTranslation('insights', { keyPrefix: 'insightsBooksPage' });
const { t: tc } = useTranslation('common');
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
