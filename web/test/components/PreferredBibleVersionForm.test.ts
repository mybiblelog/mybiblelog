// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ref } from 'vue';
import { mount } from '@vue/test-utils';
import { setActivePinia, createPinia } from 'pinia';
import PreferredBibleVersionForm from '~/components/forms/settings/PreferredBibleVersionForm.vue';
import { useSettingsWizardStep } from '~/composables/useSettingsWizardStep';

const updateSettings = vi.fn();

vi.mock('~/stores/user-settings', () => ({
  useUserSettingsStore: () => ({ updateSettings }),
}));

function mountForm(props: Record<string, unknown> = {}) {
  return mount(PreferredBibleVersionForm, {
    props,
    global: { stubs: { teleport: true } },
  });
}

beforeEach(() => {
  setActivePinia(createPinia());
  updateSettings.mockReset();
  vi.stubGlobal('useSettingsWizardStep', useSettingsWizardStep);
  vi.stubGlobal('useHydrated', () => ref(true));
});

describe('PreferredBibleVersionForm', () => {
  it('suggests this device\'s default app before one is chosen', () => {
    const wrapper = mountForm({ initialValue: 'KRV' });
    // Bible Gateway (the desktop default) has no KRV, so the default is an app that does.
    expect((wrapper.get('[data-testid="reading-app-select"]').element as HTMLSelectElement).value).toBe('BIBLECOM');
  });

  it('saves the app and translation together', async () => {
    updateSettings.mockResolvedValue(true);
    const wrapper = mountForm();

    await wrapper.get('[data-testid="reading-app-select"]').setValue('BLUELETTERBIBLE');
    await wrapper.get('[data-testid="reading-version-select"]').setValue('KJV');
    await wrapper.get('[data-testid="start-bible-next"]').trigger('click');

    expect(updateSettings).toHaveBeenCalledWith({
      preferredBibleVersion: 'KJV',
      preferredBibleApp: 'BLUELETTERBIBLE',
    });
    expect(wrapper.emitted('next')).toHaveLength(1);
  });

  it('won\'t save a translation the app doesn\'t offer', async () => {
    const wrapper = mountForm({ initialValue: 'NABRE', initialBibleApp: 'BLUELETTERBIBLE' });
    const next = wrapper.get('[data-testid="start-bible-next"]');

    expect(next.attributes('disabled')).toBeDefined();
    expect(wrapper.find('[data-testid="reading-version-not-offered"]').exists()).toBe(true);
    await next.trigger('click');
    expect(updateSettings).not.toHaveBeenCalled();

    await wrapper.get('[data-testid="reading-app-select"]').setValue('BIBLEGATEWAY');
    expect(next.attributes('disabled')).toBeUndefined();
    expect(wrapper.find('[data-testid="reading-version-not-offered"]').exists()).toBe(false);
  });
});
