// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ref } from 'vue';
import { mount, flushPromises } from '@vue/test-utils';
import { setActivePinia, createPinia } from 'pinia';
import PassageNoteEditorModal from '~/components/popups/PassageNoteEditorModal.vue';
import PassagePicker from '~/components/forms/PassagePicker.vue';
import PassageNoteManageTagsModal from '~/components/popups/PassageNoteManageTagsModal.vue';
import { usePassageNoteEditorStore } from '~/stores/passage-note-editor';
import { ApiError } from '~/helpers/api-error';
import { Bible } from '@mybiblelog/shared';

// A failed save leaves an `ApiErrorDetail` ({ field, code }) on the store, which
// has to be translated before it is rendered — printing the detail directly
// showed users "[object Object]" whenever the API was unreachable.

type HttpMock = { get: ReturnType<typeof vi.fn>; post: ReturnType<typeof vi.fn> };

let http: HttpMock;

// Mirrors the real `$terr` plugin: string errors pass through, error details
// resolve to an `api_error.<code>` message.
const terr = (error: unknown) =>
  typeof error === 'string' ? error : `api_error.${(error as { code: string }).code}`;

function stubNuxtApp(postResult: Promise<unknown>) {
  http = {
    get: vi.fn().mockResolvedValue({ data: [] }),
    post: vi.fn().mockReturnValue(postResult),
  };
  vi.stubGlobal('useNuxtApp', () => ({
    $http: http,
    $terr: terr,
    $i18n: { locale: ref('en'), t: (key: string) => key },
  }));
}

const mountModal = () =>
  mount(PassageNoteEditorModal, {
    global: {
      stubs: { teleport: true, PassagePicker: true, PassageNoteManageTagsModal: true },
    },
  });

const formError = (wrapper: ReturnType<typeof mountModal>) =>
  wrapper.find('.mbl-help--danger');

beforeEach(() => {
  setActivePinia(createPinia());
  vi.stubGlobal('useResolvedPassageNoteTags', () => ref([]));
});

describe('PassageNoteEditorModal', () => {
  it('shows a translated message when the API is unreachable', async () => {
    // No `{ error }` envelope to parse: the http plugin rethrows the raw fetch
    // failure, which the editor store maps to `unknown_error`.
    stubNuxtApp(Promise.reject(new Error('fetch failed')));
    usePassageNoteEditorStore().openEditor({ content: 'A note' });
    const wrapper = mountModal();

    await wrapper.get('[data-testid="note-editor-submit"]').trigger('click');
    await flushPromises();

    expect(formError(wrapper).text()).toBe('api_error.unknown_error');
  });

  it('shows the API error code when the request fails with one', async () => {
    stubNuxtApp(Promise.reject(new ApiError({ code: 'validation_error', errors: [{ field: null, code: 'review' }] })));
    usePassageNoteEditorStore().openEditor({ content: 'A note' });
    const wrapper = mountModal();

    await wrapper.get('[data-testid="note-editor-submit"]').trigger('click');
    await flushPromises();

    expect(formError(wrapper).text()).toBe('api_error.review');
  });

  it('falls back to the local message for codes with no translation', async () => {
    stubNuxtApp(Promise.reject(new ApiError({ code: 'teapot', errors: [] })));
    vi.stubGlobal('useI18n', () => ({
      t: (key: string) => key,
      te: (key: string) => key !== 'api_error.teapot',
      locale: ref('en'),
      locales: ref([]),
    }));
    usePassageNoteEditorStore().openEditor({ content: 'A note' });
    const wrapper = mountModal();

    await wrapper.get('[data-testid="note-editor-submit"]').trigger('click');
    await flushPromises();

    expect(formError(wrapper).text()).toBe('could_not_save');
  });

  it('saves and clears the form error when the store save resolves successfully', async () => {
    stubNuxtApp(Promise.resolve({ data: { id: 1, content: 'A note', passages: [], tags: [] } }));
    usePassageNoteEditorStore().openEditor({ content: 'A note' });
    const wrapper = mountModal();

    await wrapper.get('[data-testid="note-editor-submit"]').trigger('click');
    await flushPromises();

    expect(formError(wrapper).exists()).toBe(false);
    // A successful save resets the editor store, which closes the modal.
    expect(usePassageNoteEditorStore().open).toBe(false);
  });

  describe('passage add/edit/remove', () => {
    beforeEach(() => {
      stubNuxtApp(Promise.resolve({ data: [] }));
    });

    const genesis1v1 = Bible.makeVerseId(1, 1, 1);
    const genesis1v2 = Bible.makeVerseId(1, 1, 2);
    const picker = (wrapper: ReturnType<typeof mountModal>) => wrapper.findComponent(PassagePicker);

    it('adds a passage through the picker, which replaces the form until it commits', async () => {
      usePassageNoteEditorStore().openEditor({ content: 'A note' });
      const wrapper = mountModal();
      const store = usePassageNoteEditorStore();

      await wrapper.get('[data-testid="note-editor-add-passage"]').trigger('click');

      expect(picker(wrapper).exists()).toBe(true);
      expect(picker(wrapper).props('initial')).toBeNull();
      expect(picker(wrapper).props('removable')).toBe(false);
      expect(wrapper.find('[data-testid="note-editor"]').exists()).toBe(false);
      expect(wrapper.find('[data-testid="note-editor-submit"]').exists()).toBe(false);

      picker(wrapper).vm.$emit('commit', { startVerseId: genesis1v1, endVerseId: genesis1v2 });
      await flushPromises();

      expect(store.passageNote.passages).toEqual([{ startVerseId: genesis1v1, endVerseId: genesis1v2 }]);
      expect(picker(wrapper).exists()).toBe(false);
      expect(wrapper.get('[data-testid="note-editor-passage-0"]').text()).toBe('Genesis 1:1-2');
    });

    it('edits an existing passage from its chip, and leaves it alone on cancel', async () => {
      usePassageNoteEditorStore().openEditor({
        content: 'A note',
        passages: [{ startVerseId: genesis1v1, endVerseId: genesis1v1 }],
      });
      const wrapper = mountModal();
      const store = usePassageNoteEditorStore();

      await wrapper.get('[data-testid="note-editor-passage-0"]').trigger('click');
      expect(picker(wrapper).props('initial')).toEqual({ startVerseId: genesis1v1, endVerseId: genesis1v1 });
      expect(picker(wrapper).props('removable')).toBe(true);

      picker(wrapper).vm.$emit('cancel');
      await flushPromises();
      expect(picker(wrapper).exists()).toBe(false);
      expect(store.passageNote.passages[0]).toEqual({ startVerseId: genesis1v1, endVerseId: genesis1v1 });

      await wrapper.get('[data-testid="note-editor-passage-0"]').trigger('click');
      picker(wrapper).vm.$emit('commit', { startVerseId: genesis1v2, endVerseId: genesis1v2 });
      await flushPromises();
      expect(store.passageNote.passages).toEqual([{ startVerseId: genesis1v2, endVerseId: genesis1v2 }]);
    });

    it('removes a passage from inside the picker', async () => {
      usePassageNoteEditorStore().openEditor({
        content: 'A note',
        passages: [
          { startVerseId: genesis1v1, endVerseId: genesis1v1 },
          { startVerseId: genesis1v2, endVerseId: genesis1v2 },
        ],
      });
      const wrapper = mountModal();
      const store = usePassageNoteEditorStore();

      await wrapper.get('[data-testid="note-editor-passage-0"]').trigger('click');
      picker(wrapper).vm.$emit('remove');
      await flushPromises();

      expect(store.passageNote.passages).toEqual([{ startVerseId: genesis1v2, endVerseId: genesis1v2 }]);
      expect(picker(wrapper).exists()).toBe(false);
    });

    it('closing the modal while picking backs out of the picker only', async () => {
      usePassageNoteEditorStore().openEditor({ content: 'A note' });
      const wrapper = mountModal();
      const store = usePassageNoteEditorStore();

      await wrapper.get('[data-testid="note-editor-add-passage"]').trigger('click');
      await wrapper.get('[data-testid="modal-close"]').trigger('click');
      await flushPromises();

      expect(picker(wrapper).exists()).toBe(false);
      expect(store.open).toBe(true);
    });
  });

  // openManageTags/applyManageTags is the "Choose Tags" flow: it seeds a draft
  // selection from the note's current tags and only writes back to the note
  // when the nested modal reports 'done'; 'cancel' must leave tags untouched.
  describe('manage tags flow', () => {
    it("seeds the draft selection from the note's current tags and applies changes on done", async () => {
      stubNuxtApp(Promise.resolve({ data: {} }));
      usePassageNoteEditorStore().openEditor({ content: 'A note', tags: ['a', 'b'] });
      const wrapper = mountModal();

      await wrapper.get('[data-testid="note-editor-manage-tags"]').trigger('click');

      const manageTagsModal = wrapper.findComponent(PassageNoteManageTagsModal);
      expect(manageTagsModal.props('open')).toBe(true);
      expect(manageTagsModal.props('selectedTagIds')).toEqual(['a', 'b']);

      manageTagsModal.vm.$emit('done', ['b', 'c']);
      await flushPromises();

      expect(usePassageNoteEditorStore().passageNote.tags).toEqual(['b', 'c']);
      expect(wrapper.findComponent(PassageNoteManageTagsModal).props('open')).toBe(false);
    });

    it("leaves the note's tags unchanged when the manage-tags modal is cancelled", async () => {
      stubNuxtApp(Promise.resolve({ data: {} }));
      usePassageNoteEditorStore().openEditor({ content: 'A note', tags: ['a'] });
      const wrapper = mountModal();

      await wrapper.get('[data-testid="note-editor-manage-tags"]').trigger('click');
      const manageTagsModal = wrapper.findComponent(PassageNoteManageTagsModal);

      manageTagsModal.vm.$emit('cancel');
      await flushPromises();

      expect(usePassageNoteEditorStore().passageNote.tags).toEqual(['a']);
      expect(wrapper.findComponent(PassageNoteManageTagsModal).props('open')).toBe(false);
    });
  });
});
