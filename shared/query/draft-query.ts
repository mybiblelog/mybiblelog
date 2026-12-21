/**
 * "Draft vs. applied" editing model for query-manager UIs: a `draft` is edited
 * freely and only becomes the applied query when the user applies it.
 * `baseline` is the last-applied query, normalized, and `isDraftDirty`
 * compares the two with a stable JSON deep-equal.
 *
 * `normalize` turns a (possibly partial) applied query into a fully-populated,
 * canonically-ordered object. It must be idempotent: it is the single source of
 * truth for defaults, key order, and per-field coercion, which is what keeps the
 * JSON comparison reliable.
 */

export type DraftQueryState<T> = { draft: T; baseline: T };

export type DraftQueryNormalizer<T> = (query: Partial<T> | null | undefined) => T;

export function initDraftQuery<T>(
  applied: Partial<T> | null | undefined,
  normalize: DraftQueryNormalizer<T>,
): DraftQueryState<T> {
  return { draft: normalize(applied), baseline: normalize(applied) };
}

export function isDraftDirty<T>(state: DraftQueryState<T>): boolean {
  return JSON.stringify(state.draft) !== JSON.stringify(state.baseline);
}

export function setDraftFields<T>(state: DraftQueryState<T>, update: Partial<T>): DraftQueryState<T> {
  return { ...state, draft: { ...state.draft, ...update } };
}

/** Normalizes the draft into the query to apply, and makes it the new baseline. */
export function applyDraftQuery<T>(
  state: DraftQueryState<T>,
  normalize: DraftQueryNormalizer<T>,
): { state: DraftQueryState<T>; applied: T } {
  const applied = normalize(state.draft);
  return { state: { draft: normalize(applied), baseline: normalize(applied) }, applied };
}

/**
 * Follows a newly applied query from outside (e.g. a route change), but only
 * while the user has no in-progress edits: a dirty draft is left untouched.
 */
export function syncDraftFromApplied<T>(
  state: DraftQueryState<T>,
  applied: Partial<T> | null | undefined,
  normalize: DraftQueryNormalizer<T>,
): DraftQueryState<T> {
  return isDraftDirty(state) ? state : initDraftQuery(applied, normalize);
}
