<template>
  <div class="content-column">
    <ClientOnly>
      <reading-tracker-reset-card />
    </ClientOnly>
    <bible-report :log-entries="logEntries" @view-book-report="viewBookReport" />
  </div>
</template>

<script setup lang="ts">
import BibleReport from '~/components/bible/BibleReport.vue';
import ReadingTrackerResetCard from '~/components/ui/ReadingTrackerResetCard.vue';
import { useLogEntriesStore } from '~/stores/log-entries';
import { useAppInitStore } from '~/stores/app-init';

definePageMeta({ middleware: ['auth'] });

const { t } = useComponentI18n('pages/books/index');
const localePath = useLocalePath();
const router = useRouter();

useHead({ title: () => t('page_title') });

const logEntriesStore = useLogEntriesStore();
const logEntries = computed(() => logEntriesStore.currentLogEntries);

function viewBookReport(bookIndex: number) {
  router.push(localePath({ name: 'books-book', params: { book: bookIndex } }));
}

onMounted(async () => {
  await useAppInitStore().loadUserData();
});
</script>
