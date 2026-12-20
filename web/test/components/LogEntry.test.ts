// @vitest-environment happy-dom
import { describe, it, expect, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import LogEntry from '~/components/log/LogEntry.vue';

const passage = { startVerseId: 140001001, endVerseId: 140001025 };

describe('LogEntry', () => {
  it('renders no primary action button by default', () => {
    const wrapper = mount(LogEntry, { props: { passage } });
    expect(wrapper.find('[data-testid="log-entry-primary-action"]').exists()).toBe(false);
  });

  it('renders the primary action as a button and runs its callback on click', async () => {
    const callback = vi.fn();
    const wrapper = mount(LogEntry, {
      props: { passage, primaryAction: { label: 'Log', ariaLabel: 'Log Reading', callback } },
    });

    const button = wrapper.get('[data-testid="log-entry-primary-action"]');
    expect(button.text()).toBe('Log');
    expect(button.attributes('aria-label')).toBe('Log Reading');
    await button.trigger('click');
    expect(callback).toHaveBeenCalledOnce();
  });
});
