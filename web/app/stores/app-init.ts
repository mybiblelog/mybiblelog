import { defineStore } from 'pinia';
import { useLogEntriesStore } from '~/stores/log-entries';
import { useUserSettingsStore } from '~/stores/user-settings';
import { usePassageNoteTagsStore } from '~/stores/passage-note-tags';
import { usePassageNotesStore } from '~/stores/passage-notes';
import { useDateVerseCountsStore } from '~/stores/date-verse-counts';
import { useReadingGoalsStore } from '~/stores/reading-goals';
import { useReadingPlansStore } from '~/stores/reading-plans';

export const useAppInitStore = defineStore('app-init', {
  actions: {
    async loadUserData(): Promise<void> {
      const logEntriesStore = useLogEntriesStore();
      const userSettingsStore = useUserSettingsStore();
      const passageNoteTagsStore = usePassageNoteTagsStore();
      await userSettingsStore.loadSettings();
      await Promise.all([
        logEntriesStore.loadLogEntries(),
        passageNoteTagsStore.loadPassageNoteTags(),
        useReadingGoalsStore().loadReadingGoals(),
        useReadingPlansStore().loadEnrollments(),
      ]);
    },

    // Clear cached user data so the next loadUserData() pulls fresh from the API.
    // Call this whenever the active user changes (login, logout, admin sign-in-as).
    // Every store holding per-user data belongs here.
    resetUserData(): void {
      useLogEntriesStore().$reset();
      useUserSettingsStore().$reset();
      usePassageNoteTagsStore().$reset();
      usePassageNotesStore().$reset();
      useDateVerseCountsStore().$reset();
      useReadingGoalsStore().$reset();
      useReadingPlansStore().$reset();
    },
  },
});
