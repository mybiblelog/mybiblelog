import { describe, it, expect, vi, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import closeOpenEditors from '~/middleware/close-open-editors.global';
import { useActionSheetStore } from '~/stores/action-sheet';

type Route = { fullPath: string };
const runMiddleware = closeOpenEditors as unknown as (to: Route, from: Route) => Promise<unknown>;

beforeEach(() => {
  setActivePinia(createPinia());
  vi.stubGlobal('abortNavigation', vi.fn(() => false));
});

describe('close-open-editors middleware (client)', () => {
  it('closes an open action sheet when the route changes', async () => {
    const actionSheet = useActionSheetStore();
    actionSheet.openSheet({ title: 'Genesis 1', actions: [{ label: 'Open Bible' }] });

    await runMiddleware({ fullPath: '/books' }, { fullPath: '/books/1' });

    expect(actionSheet.open).toBe(false);
  });

  it('leaves the action sheet open when the route does not change', async () => {
    const actionSheet = useActionSheetStore();
    actionSheet.openSheet({ title: 'Genesis 1' });

    await runMiddleware({ fullPath: '/books/1' }, { fullPath: '/books/1' });

    expect(actionSheet.open).toBe(true);
  });
});
