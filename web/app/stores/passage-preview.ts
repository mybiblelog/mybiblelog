import { defineStore } from 'pinia';
import type { PassageNote } from '@mybiblelog/shared';
import { createModalStore } from '~/helpers/create-modal-store';

type PassagePreviewPayload = {
  note: PassageNote | null;
  /** The passage link the reader clicked, to mark among the note's passages. */
  activePassageIndex: number;
};

const modal = createModalStore<PassagePreviewPayload>({ note: null, activePassageIndex: 0 });

// Exported on a separate line (not `export const`) so Nuxt's auto-import
// scanner doesn't misread the spread inside `actions` as a named export.
const usePassagePreviewStore = defineStore('passage-preview', {
  state: modal.state,
  actions: {
    ...modal.actions,

    /** Shows a note's passages, marking the one at `passageIndex`. */
    openNote(note: PassageNote, passageIndex = 0): void {
      this.openModal({ note, activePassageIndex: passageIndex });
    },
  },
});

export { usePassagePreviewStore };
