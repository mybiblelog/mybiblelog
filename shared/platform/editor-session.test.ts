import { describe, it, expect } from 'vitest';
import { ApiError } from './api-error.js';
import {
  beginEditorSave,
  closedEditorSession,
  editorSaveFailed,
  endEditorSave,
  isEditorSessionDirty,
  openEditorSession,
  toEditorErrors,
  updateEditorSession,
} from './editor-session.js';

type Model = { id: number | null; name: string };

describe('editor session', () => {
  it('starts closed and never dirty', () => {
    const closed = closedEditorSession<Model>({ id: null, name: '' });
    expect(closed).toMatchObject({ open: false, baseline: null, submitting: false, errors: {} });
    expect(isEditorSessionDirty(updateEditorSession(closed, { id: null, name: 'x' }))).toBe(false);
  });

  it('is dirty after an edit and clean again once reverted', () => {
    const opened = openEditorSession<Model>({ id: 1, name: 'a' });
    expect(isEditorSessionDirty(opened)).toBe(false);
    const edited = updateEditorSession(opened, { id: 1, name: 'b' });
    expect(isEditorSessionDirty(edited)).toBe(true);
    expect(isEditorSessionDirty(updateEditorSession(edited, { id: 1, name: 'a' }))).toBe(false);
    expect(opened.model.name).toBe('a');
  });

  it('refuses a second save while one is in flight', () => {
    const saving = beginEditorSave(openEditorSession<Model>({ id: 1, name: 'a' }))!;
    expect(saving.submitting).toBe(true);
    expect(beginEditorSave(saving)).toBeNull();
    expect(endEditorSave(saving).submitting).toBe(false);
  });

  it('maps a failed save to form errors and clears submitting', () => {
    const saving = beginEditorSave(openEditorSession<Model>({ id: 1, name: '' }))!;
    const failed = editorSaveFailed(saving, new ApiError({ code: 'validation', errors: [{ field: 'name', code: 'required' }] }));
    expect(failed.submitting).toBe(false);
    expect(failed.errors.name).toMatchObject({ field: 'name', code: 'required' });
    expect(failed.model).toBe(saving.model);
  });

  it('maps a non-API error to a generic form error', () => {
    expect(toEditorErrors(new Error('boom'))).toEqual({ _form: { field: null, code: 'unknown_error' } });
  });
});
