// @vitest-environment happy-dom
import { describe, it, expect, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { setActivePinia, createPinia } from 'pinia';
import { Bible } from '@mybiblelog/shared';
import PassagePicker from '~/components/forms/PassagePicker.vue';
import { useUserSettingsStore } from '~/stores/user-settings';

const GENESIS = 1;
const RUTH = 8;
const PSALMS = 19;
const JOHN = 43;
const JUDE = 65;
const TOBIT = 67;

const range = (book: number, sc: number, sv: number, ec: number, ev: number) => ({
  startVerseId: Bible.makeVerseId(book, sc, sv),
  endVerseId: Bible.makeVerseId(book, ec, ev),
});

type Wrapper = ReturnType<typeof mount>;

const click = (wrapper: Wrapper, testId: string) => wrapper.get(`[data-testid="${testId}"]`).trigger('click');
const summary = (wrapper: Wrapper) => wrapper.get('[data-testid="passage-picker-summary"]').text();
const confirmButton = (wrapper: Wrapper) => wrapper.get('[data-testid="passage-picker-confirm"]');
const committed = (wrapper: Wrapper) => wrapper.emitted('commit')?.at(-1)?.[0];

// The test setup stubs `t` to return message keys, so labels read as keys.

beforeEach(() => {
  setActivePinia(createPinia());
});

describe('PassagePicker (new passage)', () => {
  it('opens on the book list, with every common book and no footer', () => {
    const wrapper = mount(PassagePicker);
    expect(wrapper.find('[data-testid="passage-picker-book-1"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="passage-picker-book-66"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="passage-picker-book-67"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="passage-picker-confirm"]').exists()).toBe(false);
  });

  it('lists deuterocanonical books when the reader includes them', () => {
    useUserSettingsStore().settings.includeDeuterocanonical = true;
    const wrapper = mount(PassagePicker);
    expect(wrapper.find('[data-testid="passage-picker-book-67"]').exists()).toBe(true);
  });

  it('filters the book list by the typed text', async () => {
    const wrapper = mount(PassagePicker);
    const input = wrapper.get('[data-testid="passage-picker-input"]');
    const listed = (book: number) => wrapper.find(`[data-testid="passage-picker-book-${book}"]`).exists();
    const tabs = () => wrapper.find('[data-testid="passage-picker-testament-new"]').exists();
    expect(tabs()).toBe(true);

    // Matches span both testaments, so the tabs give way while typing.
    await input.setValue('jo');
    expect(tabs()).toBe(false);
    expect(listed(6)).toBe(true); // Joshua
    expect(listed(JOHN)).toBe(true);
    expect(listed(64)).toBe(true); // 3 John: a later word starts with "jo"
    expect(listed(GENESIS)).toBe(false);

    await input.setValue('John 3:16');
    expect(listed(JOHN)).toBe(true);
    expect(listed(62)).toBe(false); // 1 John

    await input.setValue('xyz');
    expect(wrapper.find('[data-testid="passage-picker-no-book"]').exists()).toBe(true);

    await input.setValue('');
    expect(listed(GENESIS)).toBe(true);
    expect(tabs()).toBe(true);
  });

  it('adds a whole chapter: book, chapter, Add', async () => {
    const wrapper = mount(PassagePicker);
    await click(wrapper, `passage-picker-book-${JOHN}`);
    await click(wrapper, 'passage-picker-chapter-3');

    expect(summary(wrapper)).toContain('John 3');
    expect(confirmButton(wrapper).text()).toBe('add');
    await confirmButton(wrapper).trigger('click');
    expect(committed(wrapper)).toEqual(range(JOHN, 3, 1, 3, 36));
  });

  it('adds a single verse and a verse range', async () => {
    const wrapper = mount(PassagePicker);
    await click(wrapper, `passage-picker-book-${JOHN}`);
    await click(wrapper, 'passage-picker-chapter-3');
    await click(wrapper, 'passage-picker-verse-16');
    expect(summary(wrapper)).toContain('John 3:16');

    await click(wrapper, 'passage-picker-verse-21');
    expect(summary(wrapper)).toContain('John 3:16-21');
    await confirmButton(wrapper).trigger('click');
    expect(committed(wrapper)).toEqual(range(JOHN, 3, 16, 3, 21));
  });

  it('commits a whole book straight away', async () => {
    const wrapper = mount(PassagePicker);
    await click(wrapper, `passage-picker-book-${RUTH}`);
    await click(wrapper, 'passage-picker-whole-book');
    expect(committed(wrapper)).toEqual(range(RUTH, 1, 1, 4, 22));
  });

  it('makes a chapter range with Through…', async () => {
    const wrapper = mount(PassagePicker);
    await click(wrapper, `passage-picker-book-${GENESIS}`);
    await click(wrapper, 'passage-picker-chapter-3');
    await click(wrapper, 'passage-picker-through');
    await click(wrapper, 'passage-picker-strip-5');
    await confirmButton(wrapper).trigger('click');
    expect(committed(wrapper)).toEqual(range(GENESIS, 3, 1, 5, 32));
  });

  it('sets start and end verses across chapters', async () => {
    const wrapper = mount(PassagePicker);
    await click(wrapper, `passage-picker-book-${JOHN}`);
    await click(wrapper, 'passage-picker-chapter-3');
    await click(wrapper, 'passage-picker-through');
    await click(wrapper, 'passage-picker-strip-4');
    await click(wrapper, 'passage-picker-start-verse-16');
    await click(wrapper, 'passage-picker-end-verse-12');
    await confirmButton(wrapper).trigger('click');
    expect(committed(wrapper)).toEqual(range(JOHN, 3, 16, 4, 12));
  });

  it('skips the chapter grid and the strip for a one-chapter book', async () => {
    const wrapper = mount(PassagePicker);
    await click(wrapper, `passage-picker-book-${JUDE}`);
    expect(wrapper.find('[data-testid="passage-picker-strip-1"]').exists()).toBe(false);
    expect(summary(wrapper)).toContain('Jude');
    await click(wrapper, 'passage-picker-verse-20');
    await click(wrapper, 'passage-picker-verse-25');
    await confirmButton(wrapper).trigger('click');
    expect(committed(wrapper)).toEqual(range(JUDE, 1, 20, 1, 25));
  });

  it('adds a typed reference on Enter', async () => {
    const wrapper = mount(PassagePicker);
    const input = wrapper.get('[data-testid="passage-picker-input"]');
    await input.setValue('John 3:16-18');
    await input.trigger('keydown', { key: 'Enter' });
    expect(committed(wrapper)).toEqual(range(JOHN, 3, 16, 3, 18));
  });

  it('ignores Enter on a reference that does not parse', async () => {
    const wrapper = mount(PassagePicker);
    const input = wrapper.get('[data-testid="passage-picker-input"]');
    await input.setValue('not a passage');
    await input.trigger('keydown', { key: 'Enter' });
    expect(wrapper.emitted('commit')).toBeUndefined();
  });

  it('cancels from the book list', async () => {
    const wrapper = mount(PassagePicker);
    await click(wrapper, 'passage-picker-back');
    expect(wrapper.emitted('cancel')).toHaveLength(1);
  });
});

describe('PassagePicker (prefilled)', () => {
  it('opens a whole chapter on its verses, unchanged, and Done just cancels', async () => {
    const wrapper = mount(PassagePicker, { props: { initial: range(JOHN, 3, 1, 3, 36) } });
    expect(wrapper.find('[data-testid="passage-picker-verse-1"]').exists()).toBe(true);
    expect(summary(wrapper)).toContain('unchanged');
    expect(confirmButton(wrapper).text()).toBe('done');
    expect(wrapper.find('[data-testid="passage-picker-reset"]').exists()).toBe(false);

    await confirmButton(wrapper).trigger('click');
    expect(wrapper.emitted('cancel')).toHaveLength(1);
    expect(wrapper.emitted('commit')).toBeUndefined();
  });

  it('shows what changed, offers Reset, and commits an Update', async () => {
    const wrapper = mount(PassagePicker, { props: { initial: range(JOHN, 3, 1, 3, 36) } });
    await click(wrapper, 'passage-picker-verse-16');
    expect(summary(wrapper)).toContain('was');
    expect(confirmButton(wrapper).text()).toBe('update');

    await click(wrapper, 'passage-picker-reset');
    expect(summary(wrapper)).toContain('unchanged');

    await click(wrapper, 'passage-picker-verse-16');
    await confirmButton(wrapper).trigger('click');
    expect(committed(wrapper)).toEqual(range(JOHN, 3, 16, 3, 16));
  });

  it('opens a whole book on its chapter grid with Whole book on', () => {
    const wrapper = mount(PassagePicker, { props: { initial: range(RUTH, 1, 1, 4, 22) } });
    expect(wrapper.get('[data-testid="passage-picker-whole-book"]').attributes('aria-pressed')).toBe('true');
    expect(wrapper.find('[data-testid="passage-picker-chapter-1"]').exists()).toBe(true);
  });

  it('marks the verses of a range deep in Psalms', () => {
    const wrapper = mount(PassagePicker, { props: { initial: range(PSALMS, 119, 105, 119, 112) } });
    expect(wrapper.get('[data-testid="passage-picker-verse-105"]').classes()).toContain('is-start');
    expect(wrapper.get('[data-testid="passage-picker-verse-112"]').classes()).toContain('is-end');
    expect(wrapper.get('[data-testid="passage-picker-verse-104"]').classes()).not.toContain('is-in-range');
  });

  it('keeps a hidden deuterocanonical book reachable when editing it', async () => {
    const wrapper = mount(PassagePicker, { props: { initial: range(TOBIT, 2, 1, 2, 14) } });
    await click(wrapper, 'passage-picker-back');
    expect(wrapper.find(`[data-testid="passage-picker-book-${TOBIT}"]`).attributes('aria-current')).toBe('true');
  });

  it('emits remove when removable', async () => {
    const wrapper = mount(PassagePicker, { props: { initial: range(JOHN, 3, 1, 3, 36), removable: true } });
    await click(wrapper, 'passage-picker-remove');
    expect(wrapper.emitted('remove')).toHaveLength(1);
  });

  it('a whole-book edit waits for confirmation', async () => {
    const wrapper = mount(PassagePicker, { props: { initial: range(JOHN, 3, 1, 3, 36) } });
    await click(wrapper, 'passage-picker-whole-book');
    expect(wrapper.emitted('commit')).toBeUndefined();
    expect(confirmButton(wrapper).text()).toBe('update');
    await confirmButton(wrapper).trigger('click');
    expect(committed(wrapper)).toEqual(range(JOHN, 1, 1, 21, 25));
  });
});
