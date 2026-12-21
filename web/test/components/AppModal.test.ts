// @vitest-environment happy-dom
import { afterEach, describe, it, expect } from 'vitest';
import { enableAutoUnmount, mount } from '@vue/test-utils';
import AppModal from '~/components/popups/AppModal.vue';

// Render teleported content inline so it can be queried from the wrapper.
const mountModal = (props: Record<string, unknown>, slots: Record<string, string> = {}) =>
  mount(AppModal, { props, slots, global: { stubs: { teleport: true } } });

// Open modals hold a page scroll lock until unmounted; release them between tests.
enableAutoUnmount(afterEach);

describe('AppModal', () => {
  it('renders nothing when closed', () => {
    const wrapper = mountModal({ open: false });
    expect(wrapper.find('[data-testid="modal"]').exists()).toBe(false);
  });

  it('renders the title and content slot when open', () => {
    const wrapper = mountModal(
      { open: true, title: 'My Title' },
      { content: '<p class="body">hello</p>' },
    );
    expect(wrapper.find('[data-testid="modal"]').exists()).toBe(true);
    expect(wrapper.get('.mbl-modal__title').text()).toBe('My Title');
    expect(wrapper.get('.body').text()).toBe('hello');
  });

  it('emits close when the backdrop is clicked', async () => {
    const wrapper = mountModal({ open: true });
    await wrapper.get('.mbl-modal__backdrop').trigger('click');
    expect(wrapper.emitted('close')).toHaveLength(1);
  });

  it('emits close when the close button is clicked', async () => {
    const wrapper = mountModal({ open: true });
    await wrapper.get('[data-testid="modal-close"]').trigger('click');
    expect(wrapper.emitted('close')).toHaveLength(1);
  });

  it('emits close when Escape is pressed while open', async () => {
    const wrapper = mountModal({ open: true });
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted('close')).toHaveLength(1);
  });

  it('does not emit close on Escape while closed', async () => {
    const wrapper = mountModal({ open: false });
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted('close')).toBeUndefined();
  });

  it('renders the footer slot only when provided', () => {
    const withoutFooter = mountModal({ open: true });
    expect(withoutFooter.find('.mbl-modal__foot').exists()).toBe(false);

    const withFooter = mountModal({ open: true }, { footer: '<button>OK</button>' });
    expect(withFooter.find('.mbl-modal__foot').exists()).toBe(true);
  });
});

describe('AppModal scroll lock', () => {
  const overflow = () => document.body.style.overflow;

  it('locks page scroll while open, including when mounted already open', async () => {
    const wrapper = mountModal({ open: true });
    expect(overflow()).toBe('hidden');
    await wrapper.setProps({ open: false });
    expect(overflow()).toBe('');
  });

  it('keeps the page locked until the last of two stacked modals closes', async () => {
    const outer = mountModal({ open: true });
    const inner = mountModal({ open: true });
    await inner.setProps({ open: false });
    expect(overflow()).toBe('hidden');
    await outer.setProps({ open: false });
    expect(overflow()).toBe('');
  });

  it('releases its lock when unmounted while open', () => {
    const wrapper = mountModal({ open: true });
    wrapper.unmount();
    expect(overflow()).toBe('');
  });
});
