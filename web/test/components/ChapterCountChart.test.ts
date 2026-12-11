// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { ref } from 'vue';
import { setActivePinia, createPinia } from 'pinia';
import dayjs from 'dayjs';
import { Bible } from '@mybiblelog/shared';
import ChapterCountChart from '~/components/insights/ChapterCountChart.vue';

const today = dayjs().format('YYYY-MM-DD');
const yesterday = dayjs().subtract(1, 'day').format('YYYY-MM-DD');

const entries = [
  // Genesis 1–2 in full today, plus part of Genesis 3 (not counted).
  { id: 1, date: today, startVerseId: Bible.makeVerseId(1, 1, 1), endVerseId: Bible.makeVerseId(1, 3, 10) },
  // Psalm 23 in full yesterday.
  { id: 2, date: yesterday, startVerseId: Bible.makeVerseId(19, 23, 1), endVerseId: Bible.makeVerseId(19, 23, 6) },
];

beforeEach(() => {
  setActivePinia(createPinia());
  vi.stubGlobal('useI18n', () => ({
    t: (key: string, params?: Record<string, unknown>) => (params ? `${key}:${JSON.stringify(params)}` : key),
    locale: ref('en'),
  }));
});

describe('ChapterCountChart', () => {
  it('shows today, this week and the daily average', () => {
    const wrapper = mount(ChapterCountChart, { props: { entries } });
    expect(wrapper.find('[data-testid="chapters-stat-today"]').text()).toMatch(/^2/);
    const weekCount = dayjs().day() === 0 ? 2 : 3;
    expect(wrapper.find('[data-testid="chapters-stat-week"]').text()).toMatch(new RegExp(`^${weekCount}`));
    expect(wrapper.find('[data-testid="chapters-stat-average"]').text()).toMatch(/^0\.1/);
  });

  it('draws 30 daily slots and switches to 12 weekly slots', async () => {
    const wrapper = mount(ChapterCountChart, { props: { entries } });
    expect(wrapper.findAll('.chapters__hit')).toHaveLength(30);
    expect(wrapper.findAll('.chapters__bar')).toHaveLength(2);

    await wrapper.find('select').setValue('weekly');
    expect(wrapper.findAll('.chapters__hit')).toHaveLength(12);
    expect(wrapper.find('[data-testid="chapters-stat-average"]').text()).toContain('weekly_average');
  });
});
