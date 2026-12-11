export type ResolvableTag = { id: string; label?: string; color?: string };

export type ResolvedPassageNoteTag = { id: string; label: string; color: string };

export type ResolvePassageNoteTagsOptions = {
  /** Fallback colour for a tag with no colour, and for unknown/placeholder tags. */
  defaultColor: string;
  /**
   * When the tag set hasn't loaded yet (empty), render every id with this label
   * instead of dropping it — e.g. a loading dash.
   */
  placeholderLabel?: string;
  /** Keep ids that match no known tag, labelled with the raw id; otherwise they're dropped. */
  keepUnknown?: boolean;
};

/** The tags for `ids`, in `ids` order; ids that match no tag are dropped. */
export function selectTagsByIds<T extends { id: string }>(
  ids: readonly string[] | null | undefined,
  tags: readonly T[] | null | undefined,
): T[] {
  const byId = new Map((tags ?? []).map(tag => [String(tag.id), tag]));
  const selected: T[] = [];
  for (const id of ids ?? []) {
    const tag = byId.get(String(id));
    if (tag) { selected.push(tag); }
  }
  return selected;
}

/** Resolves tag ids into display-ready `{ id, label, color }` objects against the known tags. */
export function resolvePassageNoteTags(
  ids: readonly string[] | null | undefined,
  tags: readonly ResolvableTag[] | null | undefined,
  options: ResolvePassageNoteTagsOptions,
): ResolvedPassageNoteTag[] {
  const idList = ids ?? [];
  const allTags = tags ?? [];
  const { defaultColor } = options;

  if (!allTags.length && options.placeholderLabel !== undefined) {
    const label = options.placeholderLabel;
    return idList.map(id => ({ id, label, color: defaultColor }));
  }

  const byId = new Map(allTags.map(tag => [String(tag.id), tag]));
  const resolved: ResolvedPassageNoteTag[] = [];
  for (const id of idList) {
    const tag = byId.get(String(id));
    if (tag) {
      resolved.push({ id, label: tag.label ?? '', color: tag.color ?? defaultColor });
    }
    else if (options.keepUnknown) {
      resolved.push({ id, label: String(id), color: defaultColor });
    }
  }
  return resolved;
}
