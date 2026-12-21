import { describe, it, expect } from 'vitest';
import { activeMobileTab, isMobileTabBarVisible } from '~/helpers/mobile-tab-bar';

describe('activeMobileTab', () => {
  it.each([
    ['today', 'today'],
    ['books', 'bible'],
    ['books-book', 'bible'],
    ['progress', 'bible'],
    ['checklist', 'checklist'],
    ['notes', 'notes'],
    ['tags', 'notes'],
    ['settings', 'settings'],
    ['settings-reading', 'settings'],
    ['settings-delete-account', 'settings'],
  ])('maps %s to the %s tab', (routeName, tab) => {
    expect(activeMobileTab(routeName)).toBe(tab);
  });

  it.each(['calendar', 'insights', 'log', 'books-of-the-bible', 'feedback', '', null, undefined])(
    'leaves no tab active on %s',
    (routeName) => {
      expect(activeMobileTab(routeName)).toBeNull();
    },
  );
});

describe('isMobileTabBarVisible', () => {
  it('shows for signed-in users', () => {
    expect(isMobileTabBarVisible(true, 'today')).toBe(true);
    expect(isMobileTabBarVisible(true, 'calendar')).toBe(true);
  });

  it('hides for guests and during onboarding', () => {
    expect(isMobileTabBarVisible(false, 'today')).toBe(false);
    expect(isMobileTabBarVisible(true, 'start')).toBe(false);
  });
});
