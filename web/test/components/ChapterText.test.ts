// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import type { ReaderSection } from '@mybiblelog/shared';
import ChapterText from '~/components/reader/ChapterText.vue';

const verse = (chapter: number, number: number, text: string, wordsOfJesus = false) => ({
  chapter, number, text, runs: [{ text, wordsOfJesus }],
});

const sections: ReaderSection[] = [
  { heading: 'You Must Be Born Again', chapter: 3, verses: [verse(3, 1, 'There was a man'), verse(3, 2, 'The same came')] },
  { heading: null, chapter: 3, verses: [verse(3, 3, 'Verily, verily', true)] },
];

describe('ChapterText', () => {
  it('renders headings, verse numbers and words of Jesus', () => {
    const wrapper = mount(ChapterText, { props: { sections } });
    expect(wrapper.get('.chapter-text__heading').text()).toBe('You Must Be Born Again');
    expect(wrapper.findAll('.chapter-text__number').map(n => n.text())).toEqual(['1', '2', '3']);
    expect(wrapper.get('.chapter-text__jesus').text()).toBe('Verily, verily');
  });

  it('is display-only unless interactive', () => {
    const wrapper = mount(ChapterText, { props: { sections } });
    expect(wrapper.find('[role="button"]').exists()).toBe(false);
  });

  it('emits tapVerse with the verse number', async () => {
    const wrapper = mount(ChapterText, { props: { sections, interactive: true } });
    await wrapper.get('[data-verse="2"]').trigger('click');
    expect(wrapper.emitted('tapVerse')).toEqual([[2]]);
  });

  it('marks selected, highlighted and noted verses', () => {
    const wrapper = mount(ChapterText, {
      props: { sections, interactive: true, selection: [1, 2], highlight: [2, 3], notedVerses: new Set([3]) },
    });
    const v = (n: number) => wrapper.get(`[data-verse="${n}"]`);
    expect(v(1).classes()).toContain('chapter-text__verse--selected');
    expect(v(1).attributes('aria-pressed')).toBe('true');
    // Selection wins over highlight on an overlapping verse.
    expect(v(2).classes()).not.toContain('chapter-text__verse--highlighted');
    expect(v(3).classes()).toContain('chapter-text__verse--highlighted');
    expect(v(3).classes()).toContain('chapter-text__verse--noted');
    expect(v(3).attributes('aria-pressed')).toBe('false');
  });
});
