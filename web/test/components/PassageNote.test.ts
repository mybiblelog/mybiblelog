// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { setActivePinia, createPinia } from 'pinia';
import PassageNote from '~/components/notes/PassageNote.vue';
import { usePassagePreviewStore } from '~/stores/passage-preview';

vi.stubGlobal('useResolvedPassageNoteTags', () => ({ value: [] }));

beforeEach(() => setActivePinia(createPinia()));

const note = {
  id: 'n1',
  content: 'Lifted up',
  passages: [
    { startVerseId: 143003014, endVerseId: 143003015 },
    { startVerseId: 104021008, endVerseId: 104021009 },
  ],
  tags: [],
};

describe('PassageNote passage links', () => {
  it('links each passage to its chapter in the reader', () => {
    const wrapper = mount(PassageNote, { props: { note } });
    const links = wrapper.findAll('[data-testid="passage-note-passage-link"]');
    expect(links).toHaveLength(2);
    expect(links[0]!.attributes('href')).toBe('/read/43/3');
    expect(links[1]!.attributes('href')).toBe('/read/4/21');
  });

  it('opens the passage dialog at the clicked passage', async () => {
    const wrapper = mount(PassageNote, { props: { note } });
    await wrapper.findAll('[data-testid="passage-note-passage-link"]')[1]!.trigger('click');
    const store = usePassagePreviewStore();
    expect(store.open).toBe(true);
    expect(store.note?.id).toBe('n1');
    expect(store.activePassageIndex).toBe(1);
  });
});
