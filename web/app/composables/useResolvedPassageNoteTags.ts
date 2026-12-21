import type { ComputedRef, MaybeRefOrGetter } from 'vue';
import { resolvePassageNoteTags, type ResolvableTag, type ResolvedPassageNoteTag } from '@mybiblelog/shared';
import { usePassageNoteTagsStore } from '~/stores/passage-note-tags';

export type { ResolvedPassageNoteTag };

const DEFAULT_TAG_COLOR = 'var(--mbl-text-strong)';

/**
 * Reactive wrapper around the shared `resolvePassageNoteTags`, defaulting the
 * tag set to the passage-note-tags store. Used by the notes list, the note
 * editor, and the notes query manager; see the shared function for what each
 * option does.
 */
export function useResolvedPassageNoteTags(
  tagIds: MaybeRefOrGetter<Array<string> | undefined | null>,
  options: {
    tags?: MaybeRefOrGetter<ResolvableTag[] | undefined | null>;
    placeholderLabel?: () => string;
    keepUnknown?: boolean;
    defaultColor?: string;
  } = {},
): ComputedRef<ResolvedPassageNoteTag[]> {
  const passageNoteTagsStore = usePassageNoteTagsStore();

  return computed(() => {
    const allTags = toValue(options.tags) ?? passageNoteTagsStore.passageNoteTags ?? [];
    return resolvePassageNoteTags(toValue(tagIds), allTags, {
      defaultColor: options.defaultColor ?? DEFAULT_TAG_COLOR,
      // Only read the (translated) placeholder when it will actually be shown.
      placeholderLabel: !allTags.length && options.placeholderLabel ? options.placeholderLabel() : undefined,
      keepUnknown: options.keepUnknown,
    });
  });
}
