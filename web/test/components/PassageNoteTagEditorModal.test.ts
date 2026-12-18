// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ref } from 'vue';
import { mount, flushPromises } from '@vue/test-utils';
import { setActivePinia, createPinia } from 'pinia';
import PassageNoteTagEditorModal from '~/components/popups/PassageNoteTagEditorModal.vue';
import { usePassageNoteTagEditorStore } from '~/stores/passage-note-tag-editor';
import { ApiError } from '~/helpers/api-error';

async function saveWithError(error: Error) {
  vi.stubGlobal('useNuxtApp', () => ({
    $http: { get: vi.fn().mockResolvedValue({ data: [] }), post: vi.fn().mockRejectedValue(error) },
    $terr: ({ code }: { code: string }) => `api_error.${code}`,
    $i18n: { locale: ref('en'), t: (key: string) => key },
  }));
  usePassageNoteTagEditorStore().openEditor({ label: 'Prophecy' });
  const wrapper = mount(PassageNoteTagEditorModal, { global: { stubs: { teleport: true } } });

  await wrapper.get('[data-testid="tag-editor-submit"]').trigger('click');
  await flushPromises();
  return wrapper.get('.mbl-help--danger').text();
}

beforeEach(() => {
  setActivePinia(createPinia());
});

describe('PassageNoteTagEditorModal', () => {
  it('shows an error the API ties to a field', async () => {
    const error = new ApiError({ code: 'validation_error', errors: [{ field: 'label', code: 'unique' }] });
    expect(await saveWithError(error)).toBe('api_error.unique');
  });

  it('shows a form-level error', async () => {
    const error = new ApiError({ code: 'validation_error', errors: [{ field: null, code: 'review' }] });
    expect(await saveWithError(error)).toBe('api_error.review');
  });

  it('shows the unknown error message when the API is unreachable', async () => {
    expect(await saveWithError(new Error('fetch failed'))).toBe('api_error.unknown_error');
  });
});
