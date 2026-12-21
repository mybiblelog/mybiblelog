// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { setActivePinia, createPinia } from 'pinia';
import {
  Bible,
  getReadingPlan,
  planToTodayCard,
  trackerToTodayCard,
  type TodayCard,
} from '@mybiblelog/shared';
import TodayReadingCard from '~/components/today/TodayReadingCard.vue';
import { useLogEntriesStore } from '~/stores/log-entries';

const MATTHEW = 40;
const TODAY = '2026-01-02';
const plan = getReadingPlan('sermon-on-the-mount-3')!;
const enrollment = { id: 'p1', planId: plan.id, startDate: '2026-01-01', active: true };

const chapter = (date: string, c: number) => ({
  date,
  startVerseId: Bible.makeVerseId(MATTHEW, c, 1),
  endVerseId: Bible.makeVerseId(MATTHEW, c, Bible.getChapterVerseCount(MATTHEW, c)),
});

const mountCard = (card: TodayCard) => mount(TodayReadingCard, {
  props: { card },
  global: {
    stubs: { NuxtLink: { template: '<a><slot /></a>' } },
    mocks: { $n: (value: number) => String(value) },
  },
});

beforeEach(() => {
  setActivePinia(createPinia());
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${TODAY}T12:00:00`));
});
afterEach(() => vi.useRealTimers());

describe('TodayReadingCard', () => {
  it('shows a plan day with a log-all button', () => {
    const wrapper = mountCard(planToTodayCard(plan, enrollment, [chapter('2026-01-01', 5)], TODAY));
    expect(wrapper.attributes('data-kind')).toBe('plan');
    expect(wrapper.findAll('[data-testid="today-reading-item"]')).toHaveLength(1);
    expect(wrapper.find('[data-testid="today-reading-card-log-all"]').exists()).toBe(true);
  });

  it('collapses once the day is done', () => {
    const entries = [chapter('2026-01-01', 5), chapter(TODAY, 6)];
    const wrapper = mountCard(planToTodayCard(plan, enrollment, entries, TODAY));
    expect(wrapper.classes()).toContain('today-card--done');
    expect(wrapper.find('[data-testid="today-reading-card-log-all"]').exists()).toBe(false);
  });

  it('logs every unread item dated today', async () => {
    const store = useLogEntriesStore();
    const create = vi.spyOn(store, 'createLogEntry').mockResolvedValue({} as never);
    const wrapper = mountCard(planToTodayCard(plan, enrollment, [chapter('2026-01-01', 5)], TODAY));

    await wrapper.find('[data-testid="today-reading-card-log-all"]').trigger('click');
    await flushPromises();

    expect(create).toHaveBeenCalledWith({ date: TODAY, ...chapter(TODAY, 6) });
  });

  it('keeps the tracker card open with its suggestions hook', () => {
    const wrapper = mountCard(trackerToTodayCard([], TODAY, { count: 2 }));
    expect(wrapper.classes()).not.toContain('today-card--done');
    expect(wrapper.find('[data-testid="reading-suggestions"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="today-reading-card-log-all"]').exists()).toBe(false);
  });
});
