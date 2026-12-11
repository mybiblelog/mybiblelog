import { describe, it, expect, vi, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useLogEntryEditorStore } from '~/stores/log-entry-editor';
import { useLogEntriesStore } from '~/stores/log-entries';
import { ApiError } from '~/helpers/api-error';
import { confirmDiscardIfDirty } from '~/helpers/confirm-discard';

vi.mock('~/helpers/confirm-discard', () => ({
  confirmDiscardIfDirty: vi.fn(),
}));

beforeEach(() => {
  setActivePinia(createPinia());
  vi.mocked(confirmDiscardIfDirty).mockReset();
});

describe('log-entry-editor store', () => {
  it('openEditor opens the editor with a date and not submitting', () => {
    const store = useLogEntryEditorStore();
    store.openEditor({ empty: true });
    expect(store.open).toBe(true);
    expect(store.submitting).toBe(false);
    expect(store.logEntry.date).toBeTruthy();
  });

  it('setPassage replaces the passage and makes the entry valid', () => {
    const store = useLogEntryEditorStore();
    store.openEditor({ empty: true });
    expect(store.isValid).toBe(false);
    store.setPassage({ startVerseId: 143003016, endVerseId: 143003021 });
    expect(store.logEntry).toMatchObject({ book: 43, startVerseId: 143003016, endVerseId: 143003021 });
    expect(store.isValid).toBe(true);
  });

  // Guards the double-submit protection added to saveLogEntry.
  it('ignores a second save while one is in flight (no double submit)', () => {
    const entries = useLogEntriesStore();
    const create = vi.spyOn(entries, 'createLogEntry').mockReturnValue(new Promise(() => {}));
    const store = useLogEntryEditorStore();
    store.openEditor({ empty: true });

    void store.saveLogEntry();
    void store.saveLogEntry();

    expect(store.submitting).toBe(true);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('creates a new entry, resets, and clears submitting on success', async () => {
    const entries = useLogEntriesStore();
    const saved = { id: 1, date: '2026-01-01', startVerseId: 1, endVerseId: 1 };
    vi.spyOn(entries, 'createLogEntry').mockResolvedValue(saved as never);
    const store = useLogEntryEditorStore();
    store.openEditor({ empty: true });

    const result = await store.saveLogEntry();

    expect(result).toEqual(saved);
    expect(store.submitting).toBe(false);
    expect(store.open).toBe(false); // $reset() ran
  });

  it('takes the update branch when the entry has an id', async () => {
    const entries = useLogEntriesStore();
    const update = vi.spyOn(entries, 'updateLogEntry').mockResolvedValue({ id: 5 } as never);
    const create = vi.spyOn(entries, 'createLogEntry').mockResolvedValue({ id: 99 } as never);
    const store = useLogEntryEditorStore();
    store.openEditor({ empty: true });
    store.logEntry.id = 5;

    await store.saveLogEntry();

    expect(update).toHaveBeenCalledTimes(1);
    expect(create).not.toHaveBeenCalled();
  });

  it('maps ApiError field errors, clears submitting, and returns null (never throws)', async () => {
    const entries = useLogEntriesStore();
    vi.spyOn(entries, 'createLogEntry').mockRejectedValue(
      new ApiError({ code: 'validation', errors: [{ field: 'date', code: 'invalid' }] }),
    );
    const store = useLogEntryEditorStore();
    store.openEditor({ empty: true });

    const result = await store.saveLogEntry();

    expect(result).toBeNull();
    expect(store.errors.date).toEqual({ field: 'date', code: 'invalid' });
    expect(store.submitting).toBe(false);
  });

  it('maps a non-ApiError failure to the UnknownApiError fallback', async () => {
    const entries = useLogEntriesStore();
    vi.spyOn(entries, 'createLogEntry').mockRejectedValue(new Error('boom'));
    const store = useLogEntryEditorStore();
    store.openEditor({ empty: true });

    const result = await store.saveLogEntry();

    expect(result).toBeNull();
    expect(store.errors._form).toEqual({ field: null, code: 'unknown_error' });
    expect(store.submitting).toBe(false);
  });

  it('closeEditor keeps the editor open when the user cancels the discard confirm', async () => {
    vi.mocked(confirmDiscardIfDirty).mockResolvedValue(false);
    const store = useLogEntryEditorStore();
    store.openEditor({ empty: true });
    store.updateDate('2026-02-02');

    const closed = await store.closeEditor({});

    expect(confirmDiscardIfDirty).toHaveBeenCalledTimes(1);
    expect(closed).toBe(false);
    expect(store.open).toBe(true);
  });

  it('closeEditor discards and resets when the user confirms the discard', async () => {
    vi.mocked(confirmDiscardIfDirty).mockResolvedValue(true);
    const store = useLogEntryEditorStore();
    store.openEditor({ empty: true });
    store.updateDate('2026-02-02');

    const closed = await store.closeEditor({});

    expect(confirmDiscardIfDirty).toHaveBeenCalledTimes(1);
    expect(closed).toBe(true);
    expect(store.open).toBe(false);
  });

  it('allows a retry after a failed save', async () => {
    const entries = useLogEntriesStore();
    const create = vi.spyOn(entries, 'createLogEntry')
      .mockRejectedValueOnce(new ApiError({ code: 'oops' }))
      .mockResolvedValueOnce({ id: 7 } as never);
    const store = useLogEntryEditorStore();
    store.openEditor({ empty: true });

    const failed = await store.saveLogEntry();
    expect(failed).toBeNull();
    expect(store.submitting).toBe(false);

    const result = await store.saveLogEntry();
    expect(result).toEqual({ id: 7 });
    expect(create).toHaveBeenCalledTimes(2);
  });
});
