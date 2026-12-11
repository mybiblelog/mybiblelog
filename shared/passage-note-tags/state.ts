import { sortPassageNoteTags, type PassageNoteTagSortOrder } from './sort.js';
import type { PassageNoteTag } from './api.js';

/** A new sorted list with `tag` added. */
export function addPassageNoteTag(
  tags: readonly PassageNoteTag[],
  tag: PassageNoteTag,
  sortOrder: PassageNoteTagSortOrder,
): PassageNoteTag[] {
  return sortPassageNoteTags([...tags, tag], sortOrder);
}

/**
 * A new sorted list with `tag` merged over the tag that has its id, or added
 * when none does. The existing `noteCount` is kept: the update response omits
 * it (so it parses as 0), and editing a tag can't change how many notes use it.
 */
export function upsertPassageNoteTag(
  tags: readonly PassageNoteTag[],
  tag: PassageNoteTag,
  sortOrder: PassageNoteTagSortOrder,
): PassageNoteTag[] {
  const existing = tags.find(t => t.id === tag.id);
  if (!existing) { return addPassageNoteTag(tags, tag, sortOrder); }
  const merged = { ...existing, ...tag, noteCount: existing.noteCount };
  return sortPassageNoteTags(tags.map(t => (t.id === tag.id ? merged : t)), sortOrder);
}

/** A new list without the tag that has `id`; order is kept. */
export function removePassageNoteTag(tags: readonly PassageNoteTag[], id: string): PassageNoteTag[] {
  return tags.filter(t => t.id !== id);
}
