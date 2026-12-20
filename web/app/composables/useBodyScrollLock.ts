import type { Ref } from 'vue';

/**
 * Locks page scrolling while `active` is true. Locks are counted across every
 * caller, so a modal opened from inside another modal releasing its lock
 * doesn't unlock the page while the outer one is still open.
 */
let activeLocks = 0;

const apply = () => {
  document.body.style.overflow = activeLocks > 0 ? 'hidden' : '';
};

export function useBodyScrollLock(active: Ref<boolean>) {
  if (typeof document === 'undefined') { return; }

  let holding = false;
  const set = (next: boolean) => {
    if (next === holding) { return; }
    holding = next;
    activeLocks += next ? 1 : -1;
    apply();
  };

  watch(active, set, { immediate: true });
  onBeforeUnmount(() => set(false));
}
