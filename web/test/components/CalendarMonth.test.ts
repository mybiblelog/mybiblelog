// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import dayjs from 'dayjs';
import CalendarMonth from '~/components/calendar/CalendarMonth.vue';

const mountMonth = () =>
  mount(CalendarMonth, {
    props: {
      getDateVerseCounts: () => ({ total: 0, unique: 0 }),
      dailyVerseCountGoal: 10,
    },
    global: {
      // Header sub-widgets are out of scope for this test.
      stubs: { CalendarDateIndicator: true, CalendarDateSelector: true },
    },
  });

describe('CalendarMonth', () => {
  it('renders the weekday header and a full grid of day cells', () => {
    const wrapper = mountMonth();
    expect(wrapper.find('.day-of-week').exists()).toBe(true);
    const cells = wrapper.findAll('[data-testid="calendar-day"]');
    // A month grid is padded to whole weeks: 4-6 weeks * 7 days.
    expect(cells.length).toBeGreaterThanOrEqual(28);
    expect(cells.length % 7).toBe(0);
  });

  it('emits daySelected when a current-month day is clicked', async () => {
    const wrapper = mountMonth();
    const currentMonthDay = wrapper
      .findAll('[data-testid="calendar-day"]')
      .find(c => c.attributes('data-current-month') === 'true');
    expect(currentMonthDay).toBeTruthy();

    await currentMonthDay!.trigger('click');

    const emitted = wrapper.emitted('daySelected');
    expect(emitted).toBeTruthy();
    expect(emitted![0][0]).toBe(currentMonthDay!.attributes('data-date'));
  });

  it('jumps to a month picked from the header picker', async () => {
    const wrapper = mount(CalendarMonth, {
      props: {
        getDateVerseCounts: () => ({ total: 0, unique: 0 }),
        dailyVerseCountGoal: 10,
        earliestDate: '2019-04-02',
      },
      global: { stubs: { CalendarDateSelector: true } },
      attachTo: document.body,
    });

    await wrapper.find('[data-testid="calendar-month-picker-toggle"]').trigger('click');
    expect(wrapper.find('[data-testid="calendar-month-picker"]').exists()).toBe(true);

    await wrapper.find('[data-testid="calendar-month-picker-year-toggle"]').trigger('click');
    // 2019 sits on the first page of the year grid unless today is past 2030.
    const thisYear = dayjs().year();
    if (thisYear - 2019 >= 12) {
      await wrapper.find('[data-testid="calendar-month-picker-prev"]').trigger('click');
    }
    await wrapper.find('[data-year="2019"]').trigger('click');
    await wrapper.find('[data-testid="calendar-month-picker-month"][data-month="2019-04"]').trigger('click');

    expect(wrapper.find('[data-testid="calendar-month-picker"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="calendar-day"][data-date="2019-04-01"]').attributes('data-current-month')).toBe('true');
    expect(wrapper.emitted('daySelected')!.at(-1)).toEqual(['2019-04-01']);
    wrapper.unmount();
  });
});
