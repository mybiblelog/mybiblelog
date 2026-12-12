// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import CalendarMonthPicker from '~/components/calendar/CalendarMonthPicker.vue';

const bounds = { minYear: 2010, maxYear: 2026, maxMonth: 5 };

const mountPicker = (props: Partial<{ year: number; month: number }> = {}) =>
  mount(CalendarMonthPicker, {
    props: { year: 2026, month: 5, bounds, ...props },
    attachTo: document.body,
  });

const monthCell = (wrapper: ReturnType<typeof mountPicker>, key: string) =>
  wrapper.find(`[data-testid="calendar-month-picker-month"][data-month="${key}"]`);

describe('CalendarMonthPicker', () => {
  it('shows the twelve months of the displayed year with the shown month selected', () => {
    const wrapper = mountPicker({ year: 2024, month: 3 });
    expect(wrapper.findAll('[data-testid="calendar-month-picker-month"]')).toHaveLength(12);
    expect(wrapper.find('[data-testid="calendar-month-picker-year-toggle"]').text()).toContain('2024');
    expect(monthCell(wrapper, '2024-03').attributes('aria-pressed')).toBe('true');
    expect(monthCell(wrapper, '2024-01').text()).toBe('Jan');
    wrapper.unmount();
  });

  it('disables months after the current month', () => {
    const wrapper = mountPicker();
    expect(monthCell(wrapper, '2026-05').attributes('disabled')).toBeUndefined();
    expect(monthCell(wrapper, '2026-06').attributes('disabled')).toBeDefined();
    expect(wrapper.find('[data-testid="calendar-month-picker-next"]').attributes('disabled')).toBeDefined();
    wrapper.unmount();
  });

  it('steps back a year and emits the picked month', async () => {
    const wrapper = mountPicker();
    await wrapper.find('[data-testid="calendar-month-picker-prev"]').trigger('click');
    await monthCell(wrapper, '2025-11').trigger('click');
    expect(wrapper.emitted('select')).toEqual([[2025, 11]]);
    wrapper.unmount();
  });

  it('jumps years back through the year grid', async () => {
    const wrapper = mountPicker();
    await wrapper.find('[data-testid="calendar-month-picker-year-toggle"]').trigger('click');

    const years = wrapper.findAll('[data-testid="calendar-month-picker-year"]');
    expect(years.map(y => Number(y.text()))).toEqual([
      2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026,
    ]);

    // Page back: 2004–2015 page, with years before minYear disabled.
    await wrapper.find('[data-testid="calendar-month-picker-prev"]').trigger('click');
    expect(wrapper.find('[data-testid="calendar-month-picker-year-range"]').text()).toBe('2003–2014');
    expect(wrapper.find('[data-year="2009"]').attributes('disabled')).toBeDefined();
    expect(wrapper.find('[data-testid="calendar-month-picker-prev"]').attributes('disabled')).toBeDefined();

    await wrapper.find('[data-year="2012"]').trigger('click');
    await monthCell(wrapper, '2012-07').trigger('click');
    expect(wrapper.emitted('select')).toEqual([[2012, 7]]);
    wrapper.unmount();
  });

  it('opens on the nearest selectable year when the calendar is paged past the bounds', () => {
    const wrapper = mountPicker({ year: 2030, month: 1 });
    expect(wrapper.find('[data-testid="calendar-month-picker-year-toggle"]').text()).toContain('2026');
    wrapper.unmount();
  });
});
