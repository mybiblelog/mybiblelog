import type { PassageNote } from "@mybiblelog/shared";
import { create } from "zustand";

/**
 * Passage-preview store (Zustand), mirroring web `stores/passage-preview.ts`.
 * A note card's passage link raises it; the global `PassagePreviewSheet`
 * (root layout) shows the note with its passages' text. Ephemeral.
 */
type PassagePreviewState = {
  note: PassageNote | null;
  /** The passage link the reader tapped, to mark among the note's passages. */
  activePassageIndex: number;
};

export const usePassagePreviewStore = create<PassagePreviewState>(() => ({
  note: null,
  activePassageIndex: 0,
}));

export function usePassagePreview(): PassagePreviewState {
  return usePassagePreviewStore();
}

export const passagePreviewActions = {
  open: (note: PassageNote, activePassageIndex = 0): void =>
    usePassagePreviewStore.setState({ note, activePassageIndex }),
  close: (): void => usePassagePreviewStore.setState({ note: null, activePassageIndex: 0 }),
};
