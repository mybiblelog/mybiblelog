// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ref } from 'vue';
import { mount } from '@vue/test-utils';
import { getSupportedVersions, localeVersionGroups } from '@mybiblelog/shared';
import ReadingAppPicker from '~/components/forms/settings/ReadingAppPicker.vue';

const versionValues = (wrapper: ReturnType<typeof mount>) =>
  wrapper.findAll('[data-testid="reading-version-select"] option')
    .map(option => option.attributes('value'))
    .filter(value => value !== '');

beforeEach(() => {
  vi.stubGlobal('useHydrated', () => ref(true));
});

describe('ReadingAppPicker', () => {
  it('lists only the translations the chosen app offers', () => {
    const wrapper = mount(ReadingAppPicker, { props: { app: 'BLUELETTERBIBLE', version: 'KJV' } });
    const values = versionValues(wrapper);
    expect(values).not.toContain('NABRE');
    expect([...values].sort()).toEqual([...getSupportedVersions('BLUELETTERBIBLE')].sort());
  });

  it('puts the current locale\'s translations first', () => {
    vi.stubGlobal('useI18n', () => ({
      t: (key: string) => key,
      te: () => true,
      locale: ref('ko'),
      locales: ref([]),
    }));
    const wrapper = mount(ReadingAppPicker, { props: { app: 'BIBLECOM', version: 'KRV' } });
    const koOffered = localeVersionGroups.ko.filter(v => getSupportedVersions('BIBLECOM').includes(v as never));
    expect(versionValues(wrapper).slice(0, koOffered.length)).toEqual(koOffered);
  });

  it('says when the app lacks the current translation instead of swapping it', () => {
    const wrapper = mount(ReadingAppPicker, { props: { app: 'BLUELETTERBIBLE', version: 'NABRE' } });
    expect(wrapper.find('[data-testid="reading-version-not-offered"]').exists()).toBe(true);
    expect(wrapper.emitted('update:version')).toBeUndefined();
  });

  it('notes the single edition a fixed app opens, with no translation to pick', () => {
    const wrapper = mount(ReadingAppPicker, { props: { app: 'USCCB', version: 'NIV' } });
    expect(wrapper.get('[data-testid="reading-app-note"]').text()).toContain('reading_app_picker.fixed_note');
    expect(wrapper.find('[data-testid="reading-version-select"]').exists()).toBe(false);
  });

  it('notes when the app can\'t open on this device', () => {
    const wrapper = mount(ReadingAppPicker, { props: { app: 'YOUVERSIONAPP', version: 'NIV' } });
    expect(wrapper.get('[data-testid="reading-app-note"]').text()).toContain('reading_app_picker.opens_elsewhere_here');
  });

  it('emits the picked app and translation', async () => {
    const wrapper = mount(ReadingAppPicker, { props: { app: 'BIBLEGATEWAY', version: 'NIV' } });
    await wrapper.get('[data-testid="reading-app-select"]').setValue('LOGOS');
    await wrapper.get('[data-testid="reading-version-select"]').setValue('ESV');
    expect(wrapper.emitted('update:app')).toEqual([['LOGOS']]);
    expect(wrapper.emitted('update:version')).toEqual([['ESV']]);
  });
});
