import { ApiError, UnknownApiError, mapFormErrors, type ApiErrorDetail } from './api-error.js';

/**
 * Framework-neutral editor session: the open / dirty-check / save-error shell
 * that form editors wrap around their domain model. Every transition returns a
 * new session, so it can back a Pinia store, a Zustand store or `useState`
 * alike. Confirming a discard and persisting the model stay with the caller.
 */

export type EditorErrors = Record<string, ApiErrorDetail>;

export type EditorSession<Model> = {
  open: boolean;
  model: Model;
  /** JSON of the model as opened; the dirty check compares against it. `null` while closed. */
  baseline: string | null;
  errors: EditorErrors;
  submitting: boolean;
};

export function closedEditorSession<Model>(empty: Model): EditorSession<Model> {
  return { open: false, model: empty, baseline: null, errors: {}, submitting: false };
}

export function openEditorSession<Model>(model: Model): EditorSession<Model> {
  return { open: true, model, baseline: JSON.stringify(model), errors: {}, submitting: false };
}

export function updateEditorSession<Model>(session: EditorSession<Model>, model: Model): EditorSession<Model> {
  return { ...session, model };
}

/** Whether the model differs from how it was opened. A closed session is never dirty. */
export function isEditorSessionDirty<Model>(session: EditorSession<Model>): boolean {
  return session.baseline !== null && JSON.stringify(session.model) !== session.baseline;
}

/** Marks a save in flight, or returns `null` when one already is (the caller should not save again). */
export function beginEditorSave<Model>(session: EditorSession<Model>): EditorSession<Model> | null {
  return session.submitting ? null : { ...session, submitting: true };
}

/** Clears the in-flight flag after a save that didn't close the editor. */
export function endEditorSave<Model>(session: EditorSession<Model>): EditorSession<Model> {
  return { ...session, submitting: false };
}

/** Form errors for any thrown value: an `ApiError`'s field/form errors, or a generic `_form` error. */
export function toEditorErrors(err: unknown): EditorErrors {
  return mapFormErrors(err instanceof ApiError ? err : new UnknownApiError());
}

export function editorSaveFailed<Model>(session: EditorSession<Model>, err: unknown): EditorSession<Model> {
  return { ...session, submitting: false, errors: toEditorErrors(err) };
}
